/* Minimal immersive-ar anchor lifecycle renderer. It never persists a handle. */
export async function startAnchorReleaseAR({ color = () => [0.3, 0.9, 1, 0.95], onSession, onHit, onAnchor, onSelect, onVisibility, onEnd }) {
  if (!window.isSecureContext) throw new Error('実機モードには HTTPS または localhost が必要です。');
  if (!navigator.xr) throw new Error('このブラウザは WebXR を提供していません。');
  const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local', 'hit-test'], optionalFeatures: ['anchors'] });
  let ended = false, gl, program, buffer, hitSource, localSpace, anchor = null, anchorPose = null, latestHit = null;
  const removeAnchor = () => { if (anchor) { try { anchor.delete(); } catch {} anchor = null; anchorPose = null; onAnchor?.({ state: 'released' }); } };
  const clean = () => { if (ended) return; ended = true; hitSource?.cancel(); removeAnchor(); if (gl && buffer) gl.deleteBuffer(buffer); if (gl && program) gl.deleteProgram(program); onEnd?.(); };
  session.addEventListener('end', clean, { once: true });
  try {
    const canvas = document.createElement('canvas'); gl = canvas.getContext('webgl', { xrCompatible: true, alpha: true });
    if (!gl) throw new Error('WebGL を初期化できません。');
    if (gl.makeXRCompatible) await gl.makeXRCompatible();
    const layer = new XRWebGLLayer(session, gl); session.updateRenderState({ baseLayer: layer });
    const [space, viewer] = await Promise.all([session.requestReferenceSpace('local'), session.requestReferenceSpace('viewer')]); localSpace = space;
    hitSource = await session.requestHitTestSource({ space: viewer, entityTypes: ['plane'] });
    const shader = (kind, src) => { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader compile failed'); return s; };
    const vs = shader(gl.VERTEX_SHADER, 'attribute vec3 p;uniform mat4 P,V,M;void main(){gl_Position=P*V*M*vec4(p,1.);}');
    const fs = shader(gl.FRAGMENT_SHADER, 'precision mediump float;uniform vec4 C;void main(){gl_FragColor=C;}');
    program = gl.createProgram(); gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'shader link failed');
    buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.08,0,-.08,.08,0,-.08,.08,0,.08,-.08,0,-.08,.08,0,.08,-.08,0,.08]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p'), P = gl.getUniformLocation(program, 'P'), V = gl.getUniformLocation(program, 'V'), M = gl.getUniformLocation(program, 'M'), C = gl.getUniformLocation(program, 'C');
    session.addEventListener('select', async event => {
      if (session.visibilityState !== 'visible') return;
      const result = event.frame.getHitTestResults(hitSource)[0]; const pose = result?.getPose(localSpace); if (!pose) return;
      onSelect?.({ anchored: false });
      if (!session.enabledFeatures?.has('anchors') || !result?.createAnchor) { onAnchor?.({ state: 'unavailable' }); return; }
      try { removeAnchor(); anchor = await result.createAnchor(); onAnchor?.({ state: 'created' }); } catch (error) { onAnchor?.({ state: 'failed', error: error.name || 'Error' }); }
    });
    session.addEventListener('visibilitychange', () => { latestHit = null; anchorPose = null; onVisibility?.(session.visibilityState); });
    onSession?.(session, { anchors: session.enabledFeatures?.has('anchors') === true });
    const frame = (_, f) => { if (ended) return; session.requestAnimationFrame(frame); const viewerPose = session.visibilityState === 'visible' && f.getViewerPose(localSpace); if (!viewerPose) { latestHit = null; anchorPose = null; onHit?.(false); return; }
      latestHit = f.getHitTestResults(hitSource)[0]?.getPose(localSpace) || null; anchorPose = anchor ? f.getPose(anchor.anchorSpace, localSpace) : null; onHit?.(!!latestHit, !!anchorPose);
      const drawPose = anchorPose || latestHit; gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!drawPose) return;
      gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 3, gl.FLOAT, false, 0, 0); gl.uniform4fv(C, color()); gl.uniformMatrix4fv(M, false, drawPose.transform.matrix);
      for (const view of viewerPose.views) { const vp = layer.getViewport(view); gl.viewport(vp.x, vp.y, vp.width, vp.height); gl.uniformMatrix4fv(P, false, view.projectionMatrix); gl.uniformMatrix4fv(V, false, view.transform.inverse.matrix); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    };
    session.requestAnimationFrame(frame); return { session, release: removeAnchor };
  } catch (error) { try { await session.end(); } catch {} clean(); throw error; }
}
