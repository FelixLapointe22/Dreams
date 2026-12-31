/** On iPad the software keyboard may shrink only the visual viewport.
 * Move the form and its close button into view without moving the camera. */
export function bindVisualViewport(signal: AbortSignal): void {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const root = document.documentElement;
  function update(): void {
    if (!viewport) return;
    const field = document.activeElement;
    const editing = field instanceof HTMLInputElement && field.matches('[type=text], [type=number], [type=search], :not([type])');
    const height = window.innerHeight;
    if (!editing || viewport.scale !== 1 || height - viewport.height < 84) {
      root.removeAttribute('data-keyboard');
      return;
    }
    root.setAttribute('data-keyboard', '');
    root.style.setProperty('--keyboard-top', Math.ceil(viewport.offsetTop) + 'px');
    root.style.setProperty('--keyboard-bottom', Math.max(0, Math.ceil(height - viewport.offsetTop - viewport.height)) + 'px');
    field.scrollIntoView({ block: 'nearest' });
  }
  viewport.addEventListener('resize', update, { signal });
  viewport.addEventListener('scroll', update, { signal });
  document.addEventListener('focusin', update, { signal });
  document.addEventListener('focusout', () => queueMicrotask(update), { signal });
  signal.addEventListener('abort', () => root.removeAttribute('data-keyboard'), { once: true });
}
