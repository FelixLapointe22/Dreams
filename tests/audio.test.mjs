import assert from 'node:assert/strict';
import test from 'node:test';
import { WebAudioEngine } from '../src/audio/webAudioEngine.ts';

test('opening the audio device never replays cues from an interrupted session', async t => {
  const original = globalThis.AudioContext;
  t.after(() => {
    if (original) globalThis.AudioContext = original;
    else delete globalThis.AudioContext;
  });
  const opened = [];
  const device = Promise.withResolvers();
  globalThis.AudioContext = class {
    constructor(options) {
      opened.push(options);
      this.state = 'running';
    }
    createGain() { return { gain: {}, connect() {} }; }
    setSinkId(id) { assert.equal(id, ''); return device.promise; }
    async close() {}
  };

  const engine = new WebAudioEngine();
  engine.unlock();
  assert.equal(opened[0].sinkId.type, 'none');
  engine.play('step', [0, 0, 0]);
  engine.stop();
  engine.play('jump', [0, 0, 0]);
  const heard = [];
  engine.play = name => heard.push(name);
  device.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(heard, ['jump']);
  engine.dispose();

  globalThis.AudioContext.prototype.setSinkId = async () => { throw new Error('Unavailable'); };
  const fallback = new WebAudioEngine();
  fallback.unlock();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(opened.length, 3);
  assert.equal(opened[2], undefined);
  assert.equal(fallback.muted, false);
  fallback.dispose();
});
