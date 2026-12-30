import type { DreamsEditorController } from '../editor/editorController';
import { byId, decimal } from './controls';
import { download } from './filePanel';

interface Contact {
  ms: number;
  pointerId: number;
  pointerType: string;
  event: string;
  pressure: number;
  hover: boolean;
  samples: number;
}

function percentile(sorted: number[], fraction: number): number {
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)] ?? 0;
}

/** Session-only, opt-in instrumentation. No project contents, names, pointer
 * positions or network traffic. Collect only on the viewport, never in inputs. */
export function bindGestureDiagnostics(editor: DreamsEditorController): void {
  const toggle = byId('diagnostic-toggle');
  const save = byId('diagnostic-save', 'button');
  const summary = byId('diagnostic-report');
  const detail = byId('diagnostic-panel', 'details');
  const events: Contact[] = [];
  const frames: number[] = [];
  const drawingDelays: number[] = [];
  const surfaces: number[] = [];
  let session: AbortController | undefined;
  let start = 0, lastFrame = 0, contact = 0, projection = 0;

  function pointer(event: PointerEvent): void {
    const now = performance.now();
    if (event.type === 'pointerdown') contact = now;
    if (events.length === 512) events.shift();
    events.push({
      ms: Math.round((now - start) * 10) / 10,
      pointerId: event.pointerId, pointerType: event.pointerType, event: event.type,
      pressure: event.pressure, hover: event.type === 'pointermove' && !event.buttons,
      samples: event.getCoalescedEvents?.().length || 1,
    });
    if (save.disabled) save.disabled = false;
  }

  function frame(): void {
    const now = performance.now();
    if (lastFrame) {
      if (frames.length === 600) frames.shift();
      frames.push(now - lastFrame);
    }
    lastFrame = now;
    if (contact) {
      if (drawingDelays.length === 60) drawingDelays.shift();
      drawingDelays.push(now - contact);
      contact = 0;
    }
    if (editor.sdf.pending) projection ||= now;
    else if (projection) {
      if (surfaces.length === 60) surfaces.shift();
      surfaces.push(now - projection);
      projection = 0;
    }
  }

  function report() {
    const sorted = frames.slice().sort((a, b) => a - b);
    const { clientWidth, clientHeight, width, height } = editor.renderer.domElement;
    return {
      profile: editor.interaction.profile,
      viewport: [clientWidth, clientHeight], buffer: [width, height],
      pixelRatio: devicePixelRatio, splats: editor.splats.sceneCount,
      medianMs: percentile(sorted, .5), p95Ms: percentile(sorted, .95),
      frameIntervalsMs: frames, contactToNextRenderMs: drawingDelays, pendingSurfaceMs: surfaces,
      events,
    };
  }

  function refresh(): void {
    const last = events.at(-1);
    if (!last) {
      summary.textContent = session ? 'Fermez cette fiche et faites un geste dans la scène.' : 'Diagnostic arrêté.';
      return;
    }
    const { medianMs, p95Ms } = report();
    // A finger often opens the panel after the stroke. Report the raw
    // pen range independently, excluding hover, release and capture changes.
    const pen = events.filter(e => e.pointerType === 'pen' && !e.hover &&
      (e.event === 'pointerdown' || e.event === 'pointermove')).map(e => e.pressure);
    const sample = events.findLast(e => e.pointerId === last.pointerId && e.pressure > 0);
    const ms = (value: number) => value.toFixed(1).replace('.', ',') + ' ms';
    const lines = [last.pointerType + ' #' + last.pointerId + ' · ' + last.event];
    if (pen.length) lines.push('Pression du stylet · ' + decimal(Math.min(...pen)) + ' à ' + decimal(Math.max(...pen)));
    else if (sample) lines.push('Pression · ' + decimal(sample.pressure));
    lines.push('Images · médiane ' + ms(medianMs) + ' · P95 ' + ms(p95Ms));
    if (drawingDelays.length) lines.push('Contact → rendu suivant · ' + ms(drawingDelays.at(-1)!));
    if (surfaces.length) lines.push('Calcul en attente · ' + ms(surfaces.at(-1)!));
    summary.textContent = lines.join('\n');
  }

  function stop(): void {
    session?.abort();
    session = undefined;
    editor.afterRender = undefined;
  }

  toggle.onclick = () => {
    if (session) stop();
    else {
      events.length = frames.length = drawingDelays.length = surfaces.length = 0;
      lastFrame = contact = projection = 0;
      start = performance.now();
      save.disabled = true;
      session = new AbortController();
      const { signal } = session;
      for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'] as const) {
        byId('viewport-container').addEventListener(type, pointer, { capture: true, signal });
      }
      editor.afterRender = frame;
    }
    toggle.textContent = session ? 'Arrêter' : 'Démarrer';
    detail.classList.toggle('recording', !!session);
    refresh();
  };
  detail.ontoggle = refresh;
  // The sheet can reopen with this disclosure still expanded.
  const observer = new MutationObserver(() => {
    if (detail.open && !byId('studio-sidebar').hidden) refresh();
  });
  observer.observe(byId('studio-sidebar'), { attributes: true, attributeFilter: ['hidden', 'data-page'] });
  save.onclick = () => download(new Blob([JSON.stringify(report())], { type: 'application/json' }), 'gestes-splatshaper.json');
  editor.signal.addEventListener('abort', () => { stop(); observer.disconnect(); }, { once: true });
}
