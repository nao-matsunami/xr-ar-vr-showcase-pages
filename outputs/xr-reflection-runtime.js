export async function startReflectionStudy({onStatus=()=>{},onEnd=()=>{}}={}) {
  if(!window.isSecureContext||!navigator.xr)throw Error('HTTPS と WebXR 対応ブラウザが必要です。');
  const session=await navigator.xr.requestSession('immersive-ar',{optionalFeatures:['light-estimation']});
  let gl,program,buffer,probe,binding,cube=null,ended=false,quality=0,last='',vertices=0;
  const inform=s=>{if(last!==s){last=s;onStatus(s);}};
  function dispose(){if(ended)return;ended=true;cube=null;if(probe)probe.removeEventListener('reflectionchange',refresh);if(gl&&buffer)gl.deleteBuffer(buffer);if(gl&&program)gl.deleteProgram(program);onEnd();}
  function refresh(){if(ended||!binding||!probe)return;try{cube=binding.getReflectionCubeMap(probe)||null;inform(cube?'環境反射を取得。タップで反射を弱める／無効化できます。':'反射なし。主光または中立色に切り替えます。');}catch(e){cube=null;inform('反射を取得できません: '+(e.name||e.message));}}
  session.addEventListener('end',dispose,{once:true});
  try {
    gl=document.createElement('canvas').getContext('webgl',{xrCompatible:true,alpha:true});if(!gl)throw Error('WebGL を初期化できません。');
    if(gl.makeXRCompatible)await gl.makeXRCompatible();
    const layer=new XRWebGLLayer(session,gl);session.updateRenderState({baseLayer:layer});const space=await session.requestReferenceSpace('local');
    function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e||'shader compile failed');}return s;}
    const vs=shader(gl.VERTEX_SHADER,'attribute vec3 normal; uniform mat4 projection, view; varying vec3 n; varying vec3 world; void main(){n=normal;world=vec3(0.0,0.0,-1.3)+normal*0.23;gl_Position=projection*view*vec4(world,1.0);}');
    const fs=shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec3 n,world; uniform vec3 eye,light; uniform mat4 toProbe; uniform samplerCube env; uniform float weight; void main(){vec3 N=normalize(n);vec3 I=normalize(world-eye);vec3 R=mat3(toProbe)*reflect(I,N);vec3 base=light*(0.35+0.65*max(dot(N,normalize(vec3(0.4,0.8,0.5))),0.0));vec3 c=base;if(weight>0.0)c=mix(base,textureCube(env,normalize(R)).rgb,weight);float rim=pow(1.0-abs(dot(-I,N)),3.0);gl_FragColor=vec4(mix(c,vec3(0.5,0.85,1.0),rim*0.65),1.0);}');
    program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'shader link failed');
    const data=[];function point(lat,lon){return [Math.sin(lat)*Math.cos(lon),Math.cos(lat),Math.sin(lat)*Math.sin(lon)];}for(let y=0;y<18;y++)for(let x=0;x<32;x++){let a=point(Math.PI*y/18,2*Math.PI*x/32),b=point(Math.PI*(y+1)/18,2*Math.PI*x/32),c=point(Math.PI*(y+1)/18,2*Math.PI*(x+1)/32),d=point(Math.PI*y/18,2*Math.PI*(x+1)/32);data.push(...a,...b,...c,...a,...c,...d);}vertices=data.length/3;buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    const attr=gl.getAttribLocation(program,'normal'),u={};for(const n of ['projection','view','eye','light','toProbe','env','weight'])u[n]=gl.getUniformLocation(program,n);
    if(typeof session.requestLightProbe==='function'&&typeof XRWebGLBinding!=='undefined'){
      try{probe=await session.requestLightProbe();if(ended)return session;binding=new XRWebGLBinding(session,gl);probe.addEventListener('reflectionchange',refresh);refresh();}catch(e){inform('光プローブを利用できません: '+(e.name||e.message)+'。中立色で表示します。');}
    }else inform('光推定または反射 API がありません。中立色で表示します。');
    session.addEventListener('select',()=>{if(session.visibilityState!=='visible')return;quality=(quality+1)%3;inform(['反射: 強','反射: 弱','反射: 無効'][quality]+'。タップで切替。');});
    const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
    function frame(t,f){if(ended)return;session.requestAnimationFrame(frame);const pose=f.getViewerPose(space);if(!pose)return;const estimate=probe&&f.getLightEstimate?.(probe);const p=estimate?.primaryLightIntensity;const tone=v=>Math.max(.08,Math.min(1,Math.sqrt(Math.max(0,v))*.55));const light=p?[tone(p.x),tone(p.y),tone(p.z)]:[.45,.45,.45];const transform=probe&&f.getPose(space,probe.probeSpace);const usable=!!(cube&&transform&&quality!==2);gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,3,gl.FLOAT,false,0,0);gl.uniform3fv(u.light,light);gl.uniformMatrix4fv(u.toProbe,false,transform?.transform.matrix||identity);gl.uniform1f(u.weight,usable?(quality===0?.9:.3):0);if(usable){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_CUBE_MAP,cube);gl.uniform1i(u.env,0);}for(const eye of pose.views){const vp=layer.getViewport(eye);gl.viewport(vp.x,vp.y,vp.width,vp.height);gl.uniformMatrix4fv(u.projection,false,eye.projectionMatrix);gl.uniformMatrix4fv(u.view,false,eye.transform.inverse.matrix);const e=eye.transform.position;gl.uniform3fv(u.eye,[e.x,e.y,e.z]);gl.drawArrays(gl.TRIANGLES,0,vertices);}}
    session.requestAnimationFrame(frame);return session;
  }catch(e){try{await session.end();}catch{}dispose();throw e;}
}
