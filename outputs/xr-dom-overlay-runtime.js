/* Minimal real AR + DOM Overlay runtime. The caller owns interaction semantics. */
export async function startDomOverlayAR({ overlay, onSession, onSelect, onVisibility, onEnd, color = () => [0.2, 0.85, 0.96, 0.94] }) {
  if (!window.isSecureContext) throw new Error('実機モードは HTTPS または localhost が必要です。');
  if (!navigator.xr) throw new Error('このブラウザは WebXR を提供していません。');
  const supported = await navigator.xr.isSessionSupported('immersive-ar');
  if (!supported) throw new Error('この端末・ブラウザは immersive-ar を利用できません。');
  const session = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: ['local'], optionalFeatures: ['dom-overlay'], domOverlay: { root: overlay }
  });
  let ended = false, gl, program, buffer;
  const clean = () => { if (ended) return; ended = true; if (gl && buffer) gl.deleteBuffer(buffer); if (gl && program) gl.deleteProgram(program); onEnd?.(); };
  session.addEventListener('end', clean, { once: true });
  try {
    const canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl', { xrCompatible: true, alpha: true });
    if (!gl) throw new Error('WebGL を初期化できません。');
    if (gl.makeXRCompatible) await gl.makeXRCompatible();
    const layer = new XRWebGLLayer(session, gl); session.updateRenderState({ baseLayer: layer });
    const space = await session.requestReferenceSpace('local');
    const compile = (kind, src) => { const s=gl.createShader(kind); gl.shaderSource(s,src); gl.compileShader(s); if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)||'shader compile failed'); return s; };
    const vs=compile(gl.VERTEX_SHADER,'attribute vec3 p;uniform mat4 P,V;void main(){gl_Position=P*V*vec4(p,1.);}');
    const fs=compile(gl.FRAGMENT_SHADER,'precision mediump float;uniform vec4 C;void main(){gl_FragColor=C;}');
    program=gl.createProgram(); gl.attachShader(program,vs); gl.attachShader(program,fs); gl.linkProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)||'shader link failed');
    buffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buffer); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.18,-.18,-1.1,.18,-.18,-1.1,.18,.18,-1.1,-.18,-.18,-1.1,.18,.18,-1.1,-.18,.18,-1.1]),gl.STATIC_DRAW);
    const p=gl.getAttribLocation(program,'p'), P=gl.getUniformLocation(program,'P'), V=gl.getUniformLocation(program,'V'), C=gl.getUniformLocation(program,'C');
    session.addEventListener('select', ev => { if (session.visibilityState === 'visible') onSelect?.(ev); });
    session.addEventListener('visibilitychange', () => onVisibility?.(session.visibilityState));
    onSession?.(session);
    const frame = (_, f) => { if (ended) return; session.requestAnimationFrame(frame); const pose=f.getViewerPose(space); if (!pose) return; gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER,buffer); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p,3,gl.FLOAT,false,0,0); gl.uniform4fv(C,color()); for (const v of pose.views) { const vp=layer.getViewport(v); gl.viewport(vp.x,vp.y,vp.width,vp.height); gl.uniformMatrix4fv(P,false,v.projectionMatrix); gl.uniformMatrix4fv(V,false,v.transform.inverse.matrix); gl.drawArrays(gl.TRIANGLES,0,6); } };
    session.requestAnimationFrame(frame); return session;
  } catch (err) { try { await session.end(); } catch {} clean(); throw err; }
}
