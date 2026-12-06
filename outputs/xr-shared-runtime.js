/* Small WebXR rendering runtime. Each sample owns its interaction policy. */
export async function startXR({mode = 'immersive-vr', optionalFeatures = [], onSession, onSelect, onVisibility, onEnd, onFrame, getColor = () => [0.35, 0.9, 0.75, 1]}) {
  if (!window.isSecureContext) throw new Error('HTTPS または localhost で開いてください。');
  if (!navigator.xr) throw new Error('このブラウザでは WebXR を利用できません。');
  // Request synchronously in the user activation handler, before any await.
  const session = await navigator.xr.requestSession(mode, {optionalFeatures});
  let gl, program, buffer, ended = false;
  const dispose = () => {
    if (ended) return;
    ended = true;
    if (gl && buffer) gl.deleteBuffer(buffer);
    if (gl && program) gl.deleteProgram(program);
    onEnd?.();
  };
  session.addEventListener('end', dispose, {once:true});
  try {
    const canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl', {xrCompatible:true, alpha:mode === 'immersive-ar'});
    if (!gl) throw new Error('WebGL を初期化できません。');
    if (gl.makeXRCompatible) await gl.makeXRCompatible();
    const layer = new XRWebGLLayer(session, gl);
    session.updateRenderState({baseLayer:layer});
    const space = await session.requestReferenceSpace('local');
    function shader(type, source) {
      const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const message = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(message || 'shader compile failed'); }
      return s;
    }
    const vs = shader(gl.VERTEX_SHADER, 'attribute vec3 p; uniform mat4 projection; uniform mat4 view; void main(){gl_Position=projection*view*vec4(p,1.0);}');
    const fs = shader(gl.FRAGMENT_SHADER, 'precision mediump float; uniform vec4 color; void main(){gl_FragColor=color;}');
    program = gl.createProgram(); gl.attachShader(program,vs); gl.attachShader(program,fs); gl.linkProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'shader link failed');
    // A small diamond directly in front of the initial local origin.
    buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,.28,-1.4,-.28,0,-1.4,0,-.28,-1.4,0,.28,-1.4,0,-.28,-1.4,.28,0,-1.4]),gl.STATIC_DRAW);
    const pos=gl.getAttribLocation(program,'p'), projection=gl.getUniformLocation(program,'projection'), view=gl.getUniformLocation(program,'view'), color=gl.getUniformLocation(program,'color');
    session.addEventListener('select', event => { if (session.visibilityState === 'visible') onSelect?.(event); });
    session.addEventListener('visibilitychange', () => onVisibility?.(session.visibilityState));
    onSession?.(session);
    function frame(time, xrFrame) {
      if (ended) return;
      session.requestAnimationFrame(frame);
      const pose = xrFrame.getViewerPose(space);
      if (!pose) return;
      onFrame?.(xrFrame, space, layer, pose);
      gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
      gl.clearColor(0.025,0.05,0.09,mode === 'immersive-ar' ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER,buffer); gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0); gl.uniform4fv(color,getColor());
      for (const eye of pose.views) { const viewport=layer.getViewport(eye); gl.viewport(viewport.x,viewport.y,viewport.width,viewport.height); gl.uniformMatrix4fv(projection,false,eye.projectionMatrix); gl.uniformMatrix4fv(view,false,eye.transform.inverse.matrix); gl.drawArrays(gl.TRIANGLES,0,6); }
    }
    session.requestAnimationFrame(frame);
    return session;
  } catch (error) { try { await session.end(); } catch {} dispose(); throw error; }
}
