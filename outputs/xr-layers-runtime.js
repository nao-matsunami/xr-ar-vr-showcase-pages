export async function startLayerStudy({kind,onStatus=()=>{},onEnd=()=>{}}){
  if(!window.isSecureContext||!navigator.xr)throw Error('HTTPS と WebXR 対応ブラウザが必要です。');
  const session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['layers']});
  let gl,fb,binding,projection,panels=[],ended=false,visible=true,version=0,dirty={caption:false,map:false},shown={caption:0,map:0};
  function cleanup(){if(ended)return;ended=true;for(const p of panels)p.layer.destroy?.();projection?.destroy?.();if(gl&&fb)gl.deleteFramebuffer(fb);onEnd();}
  session.addEventListener('end',cleanup,{once:true});
  try{
    gl=document.createElement('canvas').getContext('webgl2',{xrCompatible:true});if(!gl)throw Error('WebGL 2 が必要です。');if(gl.makeXRCompatible)await gl.makeXRCompatible();
    if(typeof XRWebGLBinding==='undefined')throw Error('XRWebGLBinding がありません。');binding=new XRWebGLBinding(session,gl);const space=await session.requestReferenceSpace('local');fb=gl.createFramebuffer();projection=binding.createProjectionLayer({textureType:'texture'});
    function panel(name,x,y,color){const layer=binding.createQuadLayer({space,viewPixelWidth:256,viewPixelHeight:128,layout:'mono',isStatic:false});layer.width=.65;layer.height=.32;layer.transform=new XRRigidTransform({x,y,z:-1.5});return {name,layer,color};}
    panels=kind==='priority'?[panel('map',-.4,0,[.35,.2,.7,1]),panel('caption',.4,0,[.8,.5,.1,1])]:[panel('panel',0,0,[.1,.7,.5,1])];
    function updateLayers(){session.updateRenderState({layers:visible?[projection,...panels.map(p=>p.layer)]:[projection]});}
    updateLayers();
    session.addEventListener('select',()=>{if(session.visibilityState!=='visible')return;if(kind==='priority'){version++;dirty.caption=true;dirty.map=true;onStatus('両パネルに更新を要求。各 frame に字幕、地図の順で反映します。');}else{visible=!visible;updateLayers();onStatus(visible?'quad パネルを合成中。':'projection のみ。');}});
    function clear(sub,color){gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sub.colorTexture,0);const v=sub.viewport;gl.enable(gl.SCISSOR_TEST);gl.scissor(v.x,v.y,v.width,v.height);gl.viewport(v.x,v.y,v.width,v.height);gl.clearColor(...color);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);}
    function frame(t,f){if(ended)return;session.requestAnimationFrame(frame);const pose=f.getViewerPose(space);if(!pose)return;for(const eye of pose.views)clear(binding.getViewSubImage(projection,eye),[.025,.07,.13,1]);if(kind==='priority'){for(const key of ['caption','map'])if(dirty[key]){dirty[key]=false;shown[key]=version;break;}}if(visible)for(const p of panels){const c=p.color.slice();if(kind==='priority'&&shown[p.name]%2)c[0]=Math.min(1,c[0]+.18);clear(binding.getSubImage(p.layer,f),c);}}
    session.requestAnimationFrame(frame);onStatus(kind==='priority'?'実レイヤー表示中。選択で両パネルを更新します。':'実レイヤー表示中。選択でパネルを切り替えます。');return session;
  }catch(e){try{await session.end();}catch{}cleanup();throw e;}
}
