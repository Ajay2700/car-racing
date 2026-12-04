function loadLighting(T,encoded,width){
 const rgb=atob(encoded),data=new Uint16Array(rgb.length);
 for(let i=0;i<data.length;i+=4){
  const scale=2**(rgb.charCodeAt(i+3)-136);
  for(let c=0;c<3;c++)data[i+c]=T.DataUtils.toHalfFloat(Math.min(65504,rgb.charCodeAt(i+c)*scale));
  data[i+3]=T.DataUtils.toHalfFloat(1);
 }
 const source=new T.DataTexture(data,width,width/2,T.RGBAFormat,T.HalfFloatType);
 source.mapping=T.EquirectangularReflectionMapping;source.flipY=true;source.needsUpdate=true;
 return source;
}
// Keep one set of car meshes: the selected car moves between this studio and the circuit.
function makeShowroom(T,renderer,canvas){
 const room=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.05,180);
 const source=loadLighting(T,window.studioRGBE,512);
 const generator=new T.PMREMGenerator(renderer),environment=generator.fromEquirectangular(source);
 room.environment=environment.texture;source.dispose();generator.dispose();
 room.background=new T.Color(0x48505a);room.fog=new T.FogExp2(0x48505a,.037);
 const floor=new T.Mesh(new T.PlaneGeometry(280,280),new T.MeshStandardMaterial({color:0x42494e,roughness:.45,metalness:.16}));
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;floor.position.y=-.011;room.add(floor);
 const key=new T.DirectionalLight(0xfff5e7,1.45);key.position.set(2.8,6,4.5);
 key.castShadow=true;Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:17});key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.012;key.shadow.bias=-.00012;
 room.add(key,new T.HemisphereLight(0xcddfff,0x8c827b,.42));
 // Wide, feathered contact shadows keep wheel patches attached to the studio floor.
 const map=document.createElement('canvas');map.width=map.height=128;const ctx=map.getContext('2d');
 const grad=ctx.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'rgba(0,0,0,.85)');grad.addColorStop(.55,'rgba(0,0,0,.57)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
 const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(map),transparent:true,depthWrite:false});
 function shadow(){const m=new T.Mesh(new T.PlaneGeometry(1,1),shade);m.rotation.x=-Math.PI/2;room.add(m);return m;}
 const under=shadow(),patches=Array.from({length:4},shadow);
 let selected=null,angle=.69,height=.23,zoom=1,drag=null,auto=true;
 canvas.addEventListener('pointerdown',e=>{if(!selected)return;drag={x:e.clientX,y:e.clientY,id:e.pointerId};auto=false;canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;angle-=(e.clientX-drag.x)*.009;height=T.MathUtils.clamp(height+(e.clientY-drag.y)*.005,.06,.79);drag.x=e.clientX;drag.y=e.clientY;});
 canvas.addEventListener('lostpointercapture',()=>drag=null);
 canvas.addEventListener('wheel',e=>{if(!selected)return;e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.64,1.45);},{passive:false});
 function setCar(car){
  selected=car;room.add(car.group);car.group.position.set(0,0,0);car.group.rotation.set(0,0,0);
  car.body.rotation.set(0,0,0);car.knuckles.forEach(p=>p.rotation.y=0);
  const size=new T.Box3().setFromObject(car.group).getSize(new T.Vector3());
  under.scale.set(size.x*1.30,size.z*1.14,1);under.position.y=-.007;
  car.wheels.forEach((wheel,i)=>{const pos=wheel.parent.position;patches[i].position.set(pos.x,-.005,pos.z);patches[i].scale.set(.52,.72,1);});
 }
 function draw(dt){
  if(auto&&!matchMedia('(prefers-reduced-motion:reduce)').matches)angle+=dt*.032;
  const w=canvas.clientWidth,h=canvas.clientHeight,menu=document.getElementById('menu').getBoundingClientRect();
  camera.aspect=w/h;
  const compact=w<850,space=compact?Math.max(90,h-menu.height-45):h*.83;
  const width=compact?w*.93:Math.max(w*.54,w-menu.width-24);
  const distance=zoom*Math.max(4.9*h/(width*2*Math.tan(Math.PI*16/180)),2.15*h/(space*2*Math.tan(Math.PI*16/180)));
  const targetY=selected.design.kind==='utility'?.91:.69;
  camera.setViewOffset(w,h,compact?0:-menu.width*.45,compact?menu.height*.43:0,w,h);
  camera.position.set(Math.sin(angle)*Math.cos(height)*distance,targetY+Math.sin(height)*distance,Math.cos(angle)*Math.cos(height)*distance);
  camera.lookAt(0,targetY,0);renderer.render(room,camera);
 }
 return {setCar,leave(){selected=null;drag=null;},draw,environment:environment.texture};
}
