import assert from 'node:assert/strict';
import { startHitTestAR } from '../outputs/xr-2026-12-12-plane-runtime.js';

const listeners = {}; let nextFrame, cancelled = 0, drawn = 0, selected = 0, ended = 0, options;
const pose = { transform: { matrix: new Float32Array(16) } };
const hit = { getPose: () => pose };
const session = {
  visibilityState: 'visible', addEventListener: (name, callback) => { listeners[name] = callback; },
  updateRenderState() {}, requestReferenceSpace: async name => ({ name }),
  requestHitTestSource: async () => ({ cancel: () => cancelled++ }),
  requestAnimationFrame: callback => { nextFrame = callback; },
  end: async () => listeners.end()
};
const gl = new Proxy({ getShaderParameter: () => true, getProgramParameter: () => true, getAttribLocation: () => 0, drawArrays: () => drawn++ }, { get: (target, key) => target[key] ?? (() => ({})) });
globalThis.window = { isSecureContext: true };
Object.defineProperty(globalThis, 'navigator', { value: { xr: { requestSession: async (_mode, value) => { options = value; return session; } } }, configurable: true });
globalThis.document = { createElement: () => ({ getContext: () => gl }) };
globalThis.XRWebGLLayer = class { constructor() { this.framebuffer = {}; } getViewport() { return { x: 0, y: 0, width: 100, height: 100 }; } };
const running = await startHitTestAR({ onSelect: () => selected++, onEnd: () => ended++ });
assert.deepEqual(options.requiredFeatures, ['local', 'hit-test']);
const view = { projectionMatrix: new Float32Array(16), transform: { inverse: { matrix: new Float32Array(16) } } };
const frame = { getViewerPose: () => ({ views: [view] }), getHitTestResults: () => [hit] };
nextFrame(0, frame);
assert.equal(drawn, 1);
listeners.select({ frame: { getHitTestResults: () => [] } });
assert.equal(selected, 0, 'a prior hit must not be accepted for an empty select frame');
listeners.select({ frame });
assert.equal(selected, 1);
session.visibilityState = 'hidden'; listeners.visibilitychange(); listeners.select({ frame });
assert.equal(selected, 1, 'hidden input must be ignored');
await running.end();
assert.equal(cancelled, 1); assert.equal(ended, 1);
console.log('Plane AR: request, drawing, fresh selection, visibility and cleanup passed.');
