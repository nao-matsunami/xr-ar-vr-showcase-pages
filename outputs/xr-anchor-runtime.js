// AR hit-test + anchors. Requires a browser implementing both optional modules.
export async function startAnchorStudy({kind, onStatus, onEnd}) {
  if (!window.isSecureContext || !navigator.xr) throw new Error('HTTPS と WebXR 対応ブラウザが必要です。');
  const session = await navigator.xr.requestSession('immersive-ar', {requiredFeatures:['hit-test','anchors']});
  let gl, program, buffer, hitSource, stopped=false, pending=false, serial=0, lastMessage='';
  const anchors=[];
  const report = message => { if(message !== lastMessage){lastMessage=message;onStatus?.(message);} };
  function cleanup(){if(stopped)return;stopped=true;hitSource?.cancel();for(const item of anchors.splice(0))item.anchor.delete();if(gl&&buffer)gl.deleteBuffer(buffer);if(gl&&program)gl.deleteProgram(program);onEnd?.();}
  session.addEventListener('end',cleanup,{once:true});
  try {
    gl=document.createElement('canvas').getContext('webgl',{xrCompatible:true,alpha:true});
    if(!gl)throw new Error('WebGL を初期化できません。');
    if(gl.makeXRCompatible)await gl.makeXRCompatible();
    const layer=new XRWebGLLayer(session,gl);session.updateRenderState({baseLayer:layer});
    const space=await session.requestReferenceSpace('local');
    const viewer=await session.requestReferenceSpace('viewer');
    hitSource=await session.requestHitTestSource({space:viewer});
    function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e||'shader compile failed');}return s;}
    const vs=shader(gl.VERTEX_SHADER,'attribute vec3 p; uniform mat4 projection, view, model; void main(){gl_Position=projection*view*model*vec4(p,1.0);}');
    const fs=shader(gl.FRAGMENT_SHADER,'precision mediump float; uniform vec4 color; void main(){gl_FragColor=color;}');
    program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'shader link failed');
    buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    // Flat cross resting on the detected surface.
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.10,.005,-.015,.10,.005,-.015,.10,.005,.015,-.10,.005,-.015,.10,.005,.015,-.10,.005,.015,-.015,.005,-.10,.015,.005,-.10,.015,.005,.10,-.015,.005,-.10,.015,.005,.10,-.015,.005,.10]),gl.STATIC_DRAW);
    const pos=gl.getAttribLocation(program,'p'), projection=gl.getUniformLocation(program,'projection'), view=gl.getUniformLocation(program,'view'), model=gl.getUniformLocation(program,'model'), color=gl.getUniformLocation(program,'color');
    session.addEventListener('select',async event=>{
      if(stopped||pending||session.visibilityState!=='visible')return;
      if(kind==='correction'&&anchors.length){const current=anchors[0];const pose=event.frame.getPose(current.anchor.anchorSpace,space);if(!pose){report('追跡が失われたため確定できません。');return;}current.confirmed=true;report('新しい anchor pose で確定しました。');return;}
      if(kind==='ledger'&&anchors.length>=3){const oldest=anchors.shift();oldest.anchor.delete();report('最も古いアンカーを解放しました。残り '+anchors.length+' 個。');return;}
      const hit=event.frame.getHitTestResults(hitSource)[0];
      if(!hit||!hit.getPose(space)){report('面が見つかりません。ゆっくり周囲を見て再度選択してください。');return;}
      if(typeof hit.createAnchor!=='function'){report('このブラウザは hit-test anchor の生成に対応していません。');return;}
      pending=true;try{const anchor=await hit.createAnchor();if(stopped){anchor.delete();return;}anchors.push({anchor,id:++serial,confirmed:false});report(kind==='ledger'?'アンカー '+serial+' を作成。3個で次の選択が最古を解放します。':'アンカーを作成。追跡後にもう一度選択すると確定します。');}catch(e){report('アンカー作成に失敗: '+(e.name||e.message));}finally{pending=false;}
    });
    function frame(t,xrFrame){if(stopped)return;session.requestAnimationFrame(frame);const pose=xrFrame.getViewerPose(space);if(!pose)return;const hit=xrFrame.getHitTestResults(hitSource)[0];const target=hit?.getPose(space);const marks=[];if(target&&(!anchors.length||kind==='ledger'))marks.push({matrix:target.transform.matrix,color:[1,.7,.25,1]});for(const item of anchors){const p=xrFrame.getPose(item.anchor.anchorSpace,space);if(p)marks.push({matrix:p.transform.matrix,color:item.confirmed?[.3,.6,1,1]:[.25,1,.7,1]});}gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);for(const eye of pose.views){const vp=layer.getViewport(eye);gl.viewport(vp.x,vp.y,vp.width,vp.height);gl.uniformMatrix4fv(projection,false,eye.projectionMatrix);gl.uniformMatrix4fv(view,false,eye.transform.inverse.matrix);for(const mark of marks){gl.uniformMatrix4fv(model,false,mark.matrix);gl.uniform4fv(color,mark.color);gl.drawArrays(gl.TRIANGLES,0,12);}}}
    session.requestAnimationFrame(frame);report('AR 開始。床や机を見て、黄色い十字が出たら画面を選択してください。');return session;
  }catch(e){try{await session.end();}catch{}cleanup();throw e;}
}
