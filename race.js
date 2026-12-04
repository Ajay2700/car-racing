'use strict';
(() => {
const $ = id => document.getElementById(id);
const T = THREE, vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(53,1,.15,2700);
let renderer;
try { renderer = new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance'}); }
catch { $('start').disabled=true; $('menu').querySelector('p').textContent='Enable WebGL hardware acceleration to drive this circuit.'; return; }
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.14;
scene.fog=new T.FogExp2(0xb8ced7,.00165);
let seed=23056;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const mat=(color,options={})=>new T.MeshStandardMaterial({color,...options});
function object(geo,material,parent=scene){const m=new T.Mesh(geo,material);parent.add(m);return m;}
const landscape=loadLighting(T,window.trackRGBE,1024);
scene.environment=landscape;scene.background=landscape;scene.backgroundBlurriness=.025;
scene.add(new T.HemisphereLight(0xe4f0ff,0xa99e82,.65));
const sun=new T.DirectionalLight(0xffe3b5,3);scene.add(sun,sun.target);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-44,right:44,top:44,bottom:-44,near:1,far:200});sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00035;
const route=new T.CatmullRomCurve3([[-170,9,-56],[-178,12,80],[-125,21,160],[-45,25,182],[60,20,145],[112,12,118],[176,7,134],[233,6,55],[188,9,-32],[120,18,-82],[90,26,-173],[6,21,-200],[-50,13,-140],[-123,10,-144]].map(p=>vec(...p)),true);
route.arcLengthDivisions=2800;
const length=route.getLength(),N=720;
const wrap=x=>((x%length)+length)%length;
function sample(d){const u=wrap(d)/length,p=route.getPointAt(u),f=route.getTangentAt(u),r=vec(f.z,0,-f.x).normalize();return {p,f,r};}
const stations=Array.from({length:N+1},(_,i)=>sample(i*length/N));
function ribbon(a,b,height,material,options={}){
 const positions=[],uv=[],idx=[];
 for(let i=0;i<=N;i++){
  const s=stations[i];
  for(const [j,w] of [a,b].entries()){
   const q=s.p.clone().addScaledVector(s.r,w);q.y+=typeof height==='function'?height(w,i):height;
   positions.push(q.x,q.y,q.z);uv.push(j,i/N);
  }
  if(i<N){let k=2*i;idx.push(k,k+2,k+1,k+1,k+2,k+3);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 material.side=T.DoubleSide;const m=object(g,material);m.receiveShadow=true;return m;
}
const grain=document.createElement('canvas');grain.width=grain.height=256;const ctx=grain.getContext('2d'),pixels=ctx.createImageData(256,256);
for(let i=0;i<pixels.data.length;i+=4){const n=50+random()*35;pixels.data.set([n,n+2,n+4,255],i);}
ctx.putImageData(pixels,0,0);const asphalt=new T.CanvasTexture(grain);asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.repeat.set(3,210);asphalt.colorSpace=T.SRGBColorSpace;
ribbon(-8,8,0,mat(0xffffff,{map:asphalt,roughness:.91}));
for(const side of [-1,1]){
 ribbon(side*7.4,side*7.55,.024,mat(0xe6dfcd));
 ribbon(side*8,side*13,-.07,mat(0xa99e80));
 ribbon(side*13,side*95,(w,i)=>Math.abs(w)>20?-stations[i].p.y-8:-.08,mat(0x728057));
}
const sea=object(new T.PlaneGeometry(3200,3200),new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',fragmentShader:`varying vec3 p;uniform float time;void main(){float w=sin(p.z*.72+p.x*.09+time)*sin(p.x*.38+sin(p.z*.13));float glint=pow(max(0.,w),12.);float dist=length(cameraPosition-p);vec3 c=mix(vec3(.12,.43,.49)+glint*.25,vec3(.74,.81,.83),smoothstep(160.,1250.,dist));gl_FragColor=vec4(c,1.);}`}));
sea.rotation.x=-Math.PI/2;sea.position.y=-2;
const mountain=object(new T.PlaneGeometry(1500,510,110,34),mat(0x818b89,{flatShading:true,side:T.DoubleSide,vertexColors:true}));mountain.rotation.x=-Math.PI/2;mountain.position.set(0,-6,-515);
const mp=mountain.geometry.attributes.position,mc=[];
for(let i=0;i<mp.count;i++){const x=mp.getX(i),y=mp.getY(i),h=Math.max(0,(1-Math.abs(y)/255)*(125+48*Math.sin(x*.014)+36*Math.cos(x*.033)+random()*15));mp.setZ(i,h);const col=new T.Color().setHSL(.25,.08,.37+h*.0016);mc.push(col.r,col.g,col.b);}
mountain.geometry.setAttribute('color',new T.Float32BufferAttribute(mc,3));mountain.geometry.computeVertexNormals();
const pose=new T.Object3D();
function instances(geometry,material,transforms){const mesh=new T.InstancedMesh(geometry,material,transforms.length);transforms.forEach(([x,y,z,yaw,sx,sy,sz],i)=>{pose.position.set(x,y,z);pose.rotation.set(0,yaw,0);pose.scale.set(sx,sy,sz);pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);});scene.add(mesh);mesh.receiveShadow=true;return mesh;}
let rail=[],posts=[],trees=[],trunks=[],curbs=[[],[]],checks=[[],[]];
function place(s,lift,side,sx,sy,sz){let p=s.p.clone().addScaledVector(s.r,side);return [p.x,p.y+lift,p.z,Math.atan2(s.f.x,s.f.z),sx,sy,sz];}
for(let i=0;i<N;i++){
 const s=stations[i],sign=i<330?-1:1;
 for(const side of [-1,1]){rail.push(place(s,1,side*11,.18,.42,length/N+.12));if(i%3===0)posts.push(place(s,.55,side*11,.22,1.15,.23));}
 if(i%2===0)curbs[(i/2)%2].push(place(s,.045,sign*7.85,.63,.1,length/N*2+.03));
 if(i%3===0){let offset=14+random()*19,h=4+random()*7;let tr=place(s,0,offset,1,1,1);tr[1]-=(offset-13)/82*(s.p.y+8);trunks.push([tr[0],tr[1]+h*.22,tr[2],0,h*.05,h*.45,h*.05]);trees.push([tr[0],tr[1]+h*.59,tr[2],0,h*.19,h*.78,h*.19]);}
}
for(let row=0;row<3;row++)for(let j=0;j<20;j++)checks[(row+j)%2].push(place(sample(row*.75),.035,(j-9.5)*.75,.75,.035,.77));
const cube=new T.BoxGeometry();instances(cube,mat(0xb3bab7,{metalness:.55}),rail);instances(cube,mat(0x6c7270),posts);instances(cube,mat(0x8c493a),curbs[0]);instances(cube,mat(0xe4dccb),curbs[1]);instances(cube,mat(0xffffff),checks[0]);instances(cube,mat(0x15191b),checks[1]);
instances(new T.CylinderGeometry(.75,1,1,6),mat(0x544435),trunks);instances(new T.ConeGeometry(1,1,9),mat(0x314d38,{flatShading:true}),trees);
const showroom=makeShowroom(T,renderer,$('scene'));
const cars=[0,1,2,3,1,2].map((id,i)=>buildRaceCar(T,designs[id],[0x316a99,0xae2630,0x586551,0xbb231b,0x536d83,0x846448][i]));
cars.forEach(car=>scene.add(car.group));
let phase='menu',previousPhase,cam=0,clock=0,raceTime=0,count=0,speed=0,lane=0,lateral=0,meters=0,collisionDelay=0,last=0,elapsed=0;
const keys=new Set(),bots=[],views=['Chase','Hood','Wide'];
let player=cars[0], steering=0, heading=0, roll=0, pitch=0, nudge=0;
$('model').onchange=()=>{const i=Number($('model').value),picked=cars.find(car=>car.design===designs[i]);scene.add(player.group);const slot=cars.indexOf(picked);[cars[0],cars[slot]]=[picked,cars[0]];player=cars[0];showroom.setCar(player);};
$('garage').onclick=()=>{phase='menu';keys.clear();resetGrid();showroom.setCar(player);display();};
$('city-link').onclick=e=>{e.currentTarget.href='city.html?car='+$('model').value;};
let audio,osc,gain;
$('sound').onclick=async()=>{try{if(!audio){audio=new AudioContext();osc=audio.createOscillator();gain=audio.createGain();const filter=audio.createBiquadFilter();filter.frequency.value=475;osc.type='sawtooth';osc.connect(filter).connect(gain).connect(audio.destination);gain.gain.value=0;osc.start();}await audio.resume();$('sound').classList.toggle('active');$('sound').textContent=$('sound').classList.contains('active')?'Sound on':'Sound off';}catch{$('sound').textContent='Audio unavailable';}};
function view(){cam=(cam+1)%3;$('camera').textContent='View · '+views[cam];}
$('camera').onclick=view;
function resetGrid(){speed=lateral=raceTime=collisionDelay=steering=heading=roll=pitch=nudge=0;meters=-14;lane=-2.35;bots.length=0;for(let i=0;i<5;i++)bots.push({d:-14+Math.ceil(i/2)*6.2,l:i%2===0?2.35:-2.35,i,v:0});}
function display(){$('camera').hidden=phase==='menu';document.body.classList.toggle('showroom',phase==='menu');const active=phase==='drive'||phase==='count';$('menu').hidden=phase!=='menu';$('hud').hidden=!active;$('pause').hidden=!active;$('modal').hidden=!['paused','finish'].includes(phase);$('touch').hidden=!active||!matchMedia('(pointer:coarse)').matches;$('resume').hidden=phase!=='paused';}
function start(){elapsed=0;showroom.leave();scene.add(player.group);resetGrid();phase='count';count=3;keys.clear();$('signal').textContent='3';display();}
function pause(){if(phase==='paused'){phase=previousPhase;}else if(phase==='drive'||phase==='count'){previousPhase=phase;phase='paused';keys.clear();$('message').textContent='Race paused';$('summary').textContent='';$('signal').textContent='';}display();}
$('start').onclick=$('retry').onclick=start;$('pause').onclick=$('resume').onclick=pause;
addEventListener('keydown',e=>{if(e.target.tagName==='SELECT')return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys.add(e.code);if(!e.repeat){if(e.code==='KeyC')view();if(e.code==='KeyP'||e.code==='Escape')pause();}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();if(phase==='drive'||phase==='count')pause();});
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);};b.onlostpointercapture=()=>keys.delete(b.dataset.key);});
const held=(a,b)=>keys.has(a)||keys.has(b);
function rumble(ms){if(matchMedia('(pointer:coarse)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches && typeof navigator.vibrate==='function')navigator.vibrate(ms);}
function position(){return 1+bots.filter(b=>b.d>meters).length;}
function time(t){return Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0');}
function update(dt){
 if(phase==='count'){count-=dt;$('signal').textContent=count>0?Math.ceil(count):'GO';if(count<=0)phase='drive';return;}
 if(phase!=='drive')return;
 raceTime+=dt;if(raceTime>1)$('signal').textContent='';
 const gas=held('KeyW','ArrowUp'),brake=held('KeyS','ArrowDown'),steer=Number(held('KeyA','ArrowLeft'))-Number(held('KeyD','ArrowRight'));
 const s=sample(meters),next=sample(meters+5),bend=next.f.clone().sub(s.f).dot(s.r)/5;
 const previousSpeed=speed;
 speed=T.MathUtils.clamp(speed+dt*((gas?player.design.thrust:0)-(brake?31:0)-1.2-.0028*speed*speed-(Math.abs(lane)>7.5?9:0)-s.f.y*6),0,player.design.limit);
 // Filter the steering rack, then turn the chassis and let tire grip bring its velocity around.
 const damp=T.MathUtils.damp, mass=player.design.weight;
 steering=damp(steering,steer,(steer===0?5.8:4.2)/mass,dt);
 const lock=.42/(1+speed*.045);
 const yawRate=speed*Math.tan(steering*lock)/(player.design.axles[1]-player.design.axles[0]);
 heading=damp(heading,T.MathUtils.clamp(yawRate*.22,-.40,.40),4.4/mass,dt);
 lateral=damp(lateral,Math.sin(heading)*speed-bend*speed*speed*.055,5.1/mass,dt);
 roll=damp(roll,T.MathUtils.clamp((bend*speed*speed+yawRate*speed)*.0016*mass,-.078,.078),5,dt);
 pitch=damp(pitch,T.MathUtils.clamp((speed-previousSpeed)/dt*.0015,-.048,.031),4.2,dt);
 lane+=(lateral+nudge)*dt;nudge=damp(nudge,0,5,dt);
 if(Math.abs(lane)>9.75){lane=Math.sign(lane)*9.75;speed=Math.max(0,speed-12*dt);lateral=0;}
 meters+=speed*Math.cos(heading)*dt;collisionDelay=Math.max(0,collisionDelay-dt);
 for(const b of bots){const target=38+b.i*1.12+Math.sin(b.d*.014+b.i)*3-Math.abs(bend)*75;b.v=T.MathUtils.damp(b.v,target,.24,dt);b.d+=b.v*dt;b.l=T.MathUtils.damp(b.l,(b.i%2===0?2.35:-2.35)+Math.sin(b.d*.013+b.i)*1.1,1,dt);
  let gap=wrap(b.d-meters+length/2)-length/2;if(Math.abs(gap)<4.3&&Math.abs(b.l-lane)<1.95&&collisionDelay===0){speed=Math.max(0,Math.min(speed,b.v+1)*.94);nudge=lane>=b.l?4:-4;collisionDelay=.48;rumble(38);}}
 if(meters>=length*3){phase='finish';$('message').textContent='Chequered flag';$('summary').textContent='Position '+position()+' of 6 · '+time(raceTime);keys.clear();display();}
}
function align(car,d,l,v,dt){const s=sample(d);car.group.position.copy(s.p).addScaledVector(s.r,l);car.group.rotation.order='YXZ';car.group.rotation.y=Math.atan2(s.f.x,s.f.z);car.group.rotation.x=-Math.asin(s.f.y);if(car===player){car.group.rotation.y+=heading;car.body.rotation.z=roll;car.body.rotation.x=pitch;for(const pivot of car.knuckles)pivot.rotation.y=steering*.42/(1+v*.045);}
 else{car.body.rotation.set(0,0,0);for(const pivot of car.knuckles)pivot.rotation.y=0;}
 for(const w of car.wheels)w.rotation.x+=v*dt/car.design.wheel;return s;}
resetGrid();showroom.setCar(player);
function render(now){requestAnimationFrame(render);const dt=Math.min((now-last)/1000||0,.09);last=now;clock+=dt;
 if(phase==='menu'){if(gain)gain.gain.setTargetAtTime(0,audio.currentTime,.08);showroom.draw(dt);return;}
 for(let left=dt;left>0;left-=1/60)update(Math.min(left,1/60));
 let s=align(player,meters,lane,speed,phase==='drive'?dt:0);bots.forEach((b,i)=>align(cars[i+1],b.d,b.l,b.v,phase==='drive'?dt:0));
 const p=player.group.position,eye=p.clone(),look=p.clone();
 {const hood=cam===1;eye.addScaledVector(s.f,hood?.84:cam===2?-13:-8.5);eye.addScaledVector(s.r,Math.sin(heading)*(hood?.84:-2.4));eye.y+=hood?player.design.eye:cam===2?5.8:3.25;look.copy(sample(meters+(hood?28:12)).p).addScaledVector(s.r,lane+Math.sin(heading)*(hood?16:6));look.y+=hood?1.1:1.25;}
 if(cam===1||!elapsed)camera.position.copy(eye);else camera.position.lerp(eye,1-Math.exp(-14*dt));camera.lookAt(look);elapsed+=dt;
 sun.target.position.copy(p);sun.position.copy(p).add(vec(-53,66,41));sea.material.uniforms.time.value=clock;
 if(!$('hud').hidden){$('standings').textContent='LAP '+Math.min(3,1+Math.floor(Math.max(0,meters)/length))+'/3   ·   P'+position()+'/6\n'+time(raceTime);$('speed').textContent=Math.round(speed*3.6)+' km/h';}
 if(gain){gain.gain.setTargetAtTime($('sound').classList.contains('active')&&phase==='drive'?.024:0,audio.currentTime,.08);osc.frequency.setTargetAtTime(34+(speed%11)*4+speed*.7,audio.currentTime,.08);}
 renderer.render(scene,camera);
}
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();display();requestAnimationFrame(render);
})();
