/* Minimal real immersive-ar hit-test renderer. Callers keep their own UI semantics. */
export async function startHitTestAR({ color = () => [0.2, 0.95, 0.75, 0.96], onSession, onHit, onSelect, onVisibility, onEnd }) {
  if (!window.isSecureContext) throw new Error('実機モードには HTTPS または localhost が必要です。');
  if (!navigator.xr) throw new Error('このブラウザは WebXR を提供していません。');
  const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local', 'hit-test'] });
  let ended = false, gl, program, buffer, hitSource, latestPose = null;
  const clean = () => { if (ended) return; ended = true; hitSource?.cancel(); if (gl && buffer) gl.deleteBuffer(buffer); if (gl && program) gl.deleteProgram(program); onEnd?.(); };
  session.addEventListener('end', clean, { once: true });
  try {
    const canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl', { xrCompatible: true, alpha: true });
    if (!gl) throw new Error('WebGL を初期化できません。');
    if (gl.makeXRCompatible) await gl.makeXRCompatible();
    const layer = new XRWebGLLayer(session, gl); session.updateRenderState({ baseLayer: layer });
    const [space, viewer] = await Promise.all([session.requestReferenceSpace('local'), session.requestReferenceSpace('viewer')]);
    hitSource = await session.requestHitTestSource({ space: viewer, entityTypes: ['plane'] });
    const shader = (kind, src) => { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader compile failed'); return s; };
    const vs = shader(gl.VERTEX_SHADER, 'attribute vec3 p;uniform mat4 P,V,M;void main(){gl_Position=P*V*M*vec4(p,1.);}');
    const fs = shader(gl.FRAGMENT_SHADER, 'precision mediump float;uniform vec4 C;void main(){gl_FragColor=C;}');
    program = gl.createProgram(); gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'shader link failed');
    buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.07,0,-.07,.07,0,-.07,.07,0,.07,-.07,0,-.07,.07,0,.07,-.07,0,.07]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p'), P = gl.getUniformLocation(program, 'P'), V = gl.getUniformLocation(program, 'V'), M = gl.getUniformLocation(program, 'M'), C = gl.getUniformLocation(program, 'C');
    session.addEventListener('select', event => {
      if (session.visibilityState !== 'visible') return;
      try { const pose = event.frame.getHitTestResults(hitSource)[0]?.getPose(space); if (pose) onSelect?.({ event, pose }); } catch { /* Never use a stale pose for a select. */ }
    });
    session.addEventListener('visibilitychange', () => { latestPose = null; onVisibility?.(session.visibilityState); });
    onSession?.(session);
    const frame = (_, f) => { if (ended) return; session.requestAnimationFrame(frame); const viewerPose = session.visibilityState === 'visible' && f.getViewerPose(space); if (!viewerPose) { latestPose = null; onHit?.(false); return; } const result = f.getHitTestResults(hitSource)[0]; latestPose = result?.getPose(space) || null; onHit?.(!!latestPose);
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!latestPose) return;
      gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 3, gl.FLOAT, false, 0, 0); gl.uniform4fv(C, color()); gl.uniformMatrix4fv(M, false, latestPose.transform.matrix);
      for (const view of viewerPose.views) { const vp = layer.getViewport(view); gl.viewport(vp.x, vp.y, vp.width, vp.height); gl.uniformMatrix4fv(P, false, view.projectionMatrix); gl.uniformMatrix4fv(V, false, view.transform.inverse.matrix); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    };
    session.requestAnimationFrame(frame); return session;
  } catch (error) { try { await session.end(); } catch {} clean(); throw error; }
}
