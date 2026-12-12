/* Real immersive-AR mesh-detection study. Geometry stays in the current XRFrame. */
export async function startMeshPresenceAR({ color = () => [0.25, 0.9, 0.7, 0.9], onSession, onMeshes, onSelect, onVisibility, onEnd }) {
  if (!isSecureContext) throw new Error('実機モードには HTTPS または localhost が必要です。');
  if (!navigator.xr) throw new Error('このブラウザは WebXR を提供していません。');
  if (!await navigator.xr.isSessionSupported('immersive-ar')) throw new Error('この端末・ブラウザは immersive-ar を利用できません。');
  const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local', 'mesh-detection'] });
  let ended = false, gl, program, buffer, last = { count: 0, vertices: 0, fresh: false };
  const clean = () => { if (ended) return; ended = true; last = { count: 0, vertices: 0, fresh: false }; if (gl && buffer) gl.deleteBuffer(buffer); if (gl && program) gl.deleteProgram(program); onEnd?.(); };
  session.addEventListener('end', clean, { once: true });
  try {
    const canvas = document.createElement('canvas'); gl = canvas.getContext('webgl', { xrCompatible: true, alpha: true });
    if (!gl) throw new Error('WebGL を初期化できません。'); if (gl.makeXRCompatible) await gl.makeXRCompatible();
    const layer = new XRWebGLLayer(session, gl); session.updateRenderState({ baseLayer: layer }); const space = await session.requestReferenceSpace('local');
    const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader compile failed'); return s; };
    const vs = shader(gl.VERTEX_SHADER, 'attribute vec3 p;uniform mat4 P,V,M;void main(){gl_Position=P*V*M*vec4(p,1.);}'); const fs = shader(gl.FRAGMENT_SHADER, 'precision mediump float;uniform vec4 C;void main(){gl_FragColor=C;}');
    program = gl.createProgram(); gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program); gl.deleteShader(vs); gl.deleteShader(fs); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'shader link failed');
    buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.035,0,-.035,.035,0,-.035,0,.055,.035]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p'), P = gl.getUniformLocation(program, 'P'), V = gl.getUniformLocation(program, 'V'), M = gl.getUniformLocation(program, 'M'), C = gl.getUniformLocation(program, 'C');
    session.addEventListener('select', event => { if (session.visibilityState === 'visible' && last.fresh) onSelect?.({ event, ...last }); }); session.addEventListener('visibilitychange', () => { last = { count: 0, vertices: 0, fresh: false }; onVisibility?.(session.visibilityState); }); onSession?.(session);
    const render = (_, frame) => { if (ended) return; session.requestAnimationFrame(render); const pose = frame.getViewerPose(space); if (!pose) return; const meshes = frame.detectedMeshes ? [...frame.detectedMeshes] : []; const entries = meshes.map(mesh => ({ mesh, pose: frame.getPose(mesh.meshSpace, space) })).filter(x => x.pose); const vertices = entries.reduce((n, x) => n + (x.mesh.vertices?.length || 0) / 3, 0); last = { count: entries.length, vertices: Math.round(vertices), fresh: true }; onMeshes?.(last);
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!entries.length) return; gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 3, gl.FLOAT, false, 0, 0); gl.uniform4fv(C, color(last));
      for (const view of pose.views) { const vp = layer.getViewport(view); gl.viewport(vp.x, vp.y, vp.width, vp.height); gl.uniformMatrix4fv(P, false, view.projectionMatrix); gl.uniformMatrix4fv(V, false, view.transform.inverse.matrix); for (const item of entries.slice(0, 12)) { gl.uniformMatrix4fv(M, false, item.pose.transform.matrix); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
    }; session.requestAnimationFrame(render); return session;
  } catch (error) { try { await session.end(); } catch {} clean(); throw error; }
}
