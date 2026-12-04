'use strict';
(() => {
 const T=THREE,$=id=>document.getElementById(id),road=$('road'),params=new URLSearchParams(location.search);
 const colors=[0x32689b,0xbe3545,0x59694f,0xb9231a];
 const kinds=['coupe','hatch','utility','sport'];
 let model=Number(params.get('car'))||0;
 if(!Number.isInteger(model)||model<0||model>3)model=0;
 let renderer;
 try { renderer=new T.WebGLRenderer({canvas:road,antialias:true,powerPreference:'high-performance'}); }
 catch { $('boot').textContent='Enable WebGL in your browser to drive the city.';return; }
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(59,1,.12,1800),clock=new T.Clock();
 const sky=loadLighting(T,window.trackRGBE,1024);scene.background=sky;scene.environment=sky;scene.backgroundBlurriness=.028;
 scene.fog=new T.FogExp2(0xbfcbd4,.00145);
 const sun=new T.DirectionalLight(0xffe1b6,2.5),fill=new T.HemisphereLight(0xd7ebff,0x9b8d76,.6);
 sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:2,far:230});sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00025;sun.shadow.normalBias=.045;
 scene.add(sun,sun.target,fill);
 const world=window.buildCityWorld(T,scene),sim=new window.CityDrive({solids:world.solids,car:kinds[model]});
 const activities=new window.CityActivities();
 const routes=window.CITY_ROUTES,menu=$('panel'),atlas=$('atlas'),keys=new Set(),remote=new Map(),templates=new Map(),actors=new Map();
 let currentCar,roomClient=null,connected=false,roomName='',networkRace=null,serverOffset=0,sendGateAt=0,inviteOrigin=location.origin;
 let view=0,dusk=false,waypoint=null,toastUntil=0,toastText='',cameraSnap=true,yawOrbit=0,pitchOrbit=0,drag=null,followYaw=null,lastHud=0,soloResult=false,roomResult='';
 const views=['Chase','Hood','Wide'];
 $('car').value=String(model);$('room').value=params.get('room')||'COAST';
 routes.forEach((r,i)=>$('route').add(new Option(r.name,i)));
 function message(text,seconds=2){toastText=text;toastUntil=performance.now()+seconds*1000;}
 function activeDialog(){return menu.open||atlas.open;}
 function openDialog(dialog){keys.clear();if(!dialog.open)dialog.showModal();}
 $('menu').onclick=()=>openDialog(menu);$('map-toggle').onclick=()=>openDialog(atlas);
 document.querySelectorAll('dialog .close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
 $('map-done').onclick=()=>atlas.close();
 function resetCamera(){cameraSnap=true;followYaw=null;yawOrbit=pitchOrbit=0;}
 function setView(){view=(view+1)%3;$('camera').textContent=views[view];resetCamera();}
 $('camera').onclick=setView;
 $('recover').onclick=()=>{sim.reset();resetCamera();menu.close();message('Back on the road');};
 $('light').onclick=()=>{dusk=!dusk;$('light').textContent='Light · '+(dusk?'Sunset':'Day');sun.color.setHex(dusk?0xffa263:0xffe1b6);sun.intensity=dusk?1.4:2.5;fill.intensity=dusk?.30:.6;scene.backgroundIntensity=dusk?.52:1;scene.fog.color.setHex(dusk?0xaa8e87:0xbfcbd4);renderer.toneMappingExposure=dusk?.78:1.04;};
 // Shared source geometry and textures allow every visible driver to use a detailed car.
 function template(id,paint=colors[id],ambient=false){
  const key=id+'-'+paint+'-'+ambient;
  if(!templates.has(key)){
   const design=ambient?{...designs[id],build:(T,color)=>window.buildTrafficModel(T,id,color)}:designs[id];
   templates.set(key,buildRaceCar(T,design,paint));
  }
  return templates.get(key);
 }
 function vehicle(id,paint,ambient=false){
  const base=template(id,paint,ambient),group=base.group.clone(true),body=group.children[0],pivots=group.children.slice(1);
  scene.add(group);return {id,group,body,pivots,wheels:pivots.map(p=>p.children[0])};
 }
 function selectCar(){if(currentCar)scene.remove(currentCar.group);currentCar=vehicle(model);sim.setCar(kinds[model]);}
 selectCar();
 $('car').onchange=()=>{if(roomClient){$('car').value=String(model);message('Leave the room to change cars');return;}model=Number($('car').value);selectCar();resetCamera();};
 function applyPose(car,p,dt){
  car.group.position.set(p.x,0,p.z);car.group.rotation.y=p.heading;
  car.body.rotation.z=p.roll||0;car.body.rotation.x=p.pitch||0;
  for(const pivot of car.pivots){if(pivot.position.z>0)pivot.rotation.y=p.steer||0;const wheel=pivot.children[0];wheel.rotation.x=Number.isFinite(p.wheelSpin)?p.wheelSpin:wheel.rotation.x+(p.speed||0)*dt/designs[car.id].wheel;}
 }
 function driveInput(){return {throttle:Number(keys.has('KeyW')||keys.has('ArrowUp')),brake:Number(keys.has('KeyS')||keys.has('ArrowDown')),steer:Number(keys.has('KeyA')||keys.has('ArrowLeft'))-Number(keys.has('KeyD')||keys.has('ArrowRight')),handbrake:keys.has('Space')};}
 addEventListener('keydown',e=>{if(activeDialog()||e.metaKey||e.ctrlKey||e.altKey)return;if(['Space','ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;
  if(e.code==='KeyC')setView();if(e.code==='KeyM')openDialog(atlas);if(e.code==='Escape'||e.code==='KeyP')openDialog(menu);});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();});
 document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);};b.onlostpointercapture=()=>keys.delete(b.dataset.key);});
 road.onpointerdown=e=>{road.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};};
 road.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;yawOrbit-=(e.clientX-drag.x)*.008;pitchOrbit=T.MathUtils.clamp(pitchOrbit+(e.clientY-drag.y)*.009,-.15,.9);drag.x=e.clientX;drag.y=e.clientY;};
 road.onlostpointercapture=()=>{drag=null;};
 let audio,engine,gain,sound=false;
 $('audio').onclick=async()=>{try{if(!audio){audio=new AudioContext();engine=audio.createOscillator();const filter=audio.createBiquadFilter();filter.frequency.value=530;gain=audio.createGain();gain.gain.value=0;engine.type='sawtooth';engine.connect(filter).connect(gain).connect(audio.destination);engine.start();}await audio.resume();sound=!sound;$('audio').textContent=sound?'Sound on':'Sound off';}catch{$('audio').textContent='Unavailable';}};
 function district(p){if(p.x< -315)return 'Pacific waterfront';if(p.z< -240)return 'Canyon foothills';if(p.x>125)return 'Downtown';if(p.z>220)return 'Arts district';return 'Sunset district';}
 function animateCamera(p,dt){
  const alpha=1-Math.exp(-7*dt),angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  if(!drag&&Math.abs(p.speed)>2){yawOrbit*=Math.exp(-2*dt);pitchOrbit*=Math.exp(-2*dt);}
  if(followYaw===null)followYaw=p.heading;else followYaw+=angleDelta(followYaw,p.heading)*alpha;
  const yaw=view===1?p.heading+yawOrbit:followYaw+yawOrbit;
  const dir=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),eye=new T.Vector3(p.x,0,p.z),aim=eye.clone();
  if(view===1){eye.addScaledVector(new T.Vector3(Math.sin(p.heading),0,Math.cos(p.heading)),.94);eye.y=designs[model].eye;aim.copy(eye).addScaledVector(dir,18);aim.y+=pitchOrbit*8-.22;}
  else{
   const dist=(view===2?12:7.7)+Math.min(Math.abs(p.speed)*.031,2);
   eye.addScaledVector(dir,-dist*Math.cos(pitchOrbit));eye.y=(view===2?5.5:3.0)+Math.sin(pitchOrbit)*dist;
   aim.y=1.05;aim.addScaledVector(dir,view===2?1.6:2.1);
   // Pull the camera forward when a building would stand between it and the car.
   for(const b of world.solids){let near=0,far=1;
    if(Math.max(p.x,eye.x)<b.minX||Math.min(p.x,eye.x)>b.maxX||Math.max(p.z,eye.z)<b.minZ||Math.min(p.z,eye.z)>b.maxZ)continue;
    for(const [a,d,lo,hi] of [[p.x,eye.x-p.x,b.minX-.12,b.maxX+.12],[p.z,eye.z-p.z,b.minZ-.12,b.maxZ+.12]]){
     if(Math.abs(d)<.0001){if(a<lo||a>hi)far=-1;continue;}
     const u=(lo-a)/d,v=(hi-a)/d;near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v));}
    if(near>0&&near<=far){const t=Math.max(.1,near-.04);eye.x=p.x+(eye.x-p.x)*t;eye.z=p.z+(eye.z-p.z)*t;}
   }
  }
  if(cameraSnap||view===1)camera.position.copy(eye);else camera.position.lerp(eye,1-Math.exp(-15*dt));camera.lookAt(aim);cameraSnap=false;
  sun.target.position.set(p.x,0,p.z);sun.position.set(p.x-53,dusk?33:74,p.z+46);
 }
 const localTraffic=sim.traffic;
 let trafficSnapshot=null;
 function localStreets(){trafficSnapshot=null;sim.sharedTraffic=false;sim.traffic=localTraffic;}
 function showLedger(){
  $('taxi-ledger').textContent=activities.completed+' trips completed · $'+activities.earnings+' earned';
  $('fare').textContent=activities.fare?'Cancel current fare':'Accept fare';
  $('fare').disabled=!!sim.race||!!(netEntry()&&!netEntry().finishedAt);
 }
 $('fare').onclick=()=>{
  if(activities.fare){activities.cancelFare();showLedger();return;}
  activities.beginFare(sim.player);showLedger();menu.close();message('Pick up your passenger');
 };
 function stopRoom(){const client=roomClient;roomClient=null;client?.leave();connected=false;networkRace=null;remote.clear();localStreets();syncRoomUI();}
 function syncRoomUI(){showLedger();$('join').hidden=connected;$('connected').hidden=!connected;$('car').disabled=connected||!!sim.race;$('abandon').hidden=!sim.race&&!(netEntry()&&!netEntry().finishedAt);$('enter').textContent=connected?'Start room race':'Start solo race';}
 function setNetRace(r){
  if(r&&(!networkRace||networkRace.id!==r.id)){
   sim.leaveRace();const slot=r.entrants.findIndex(e=>e.id===r.selfId);
   if(slot>=0){activities.cancelFare();sim.spawnOnGrid(r.routeIndex,slot);resetCamera();if(menu.open)menu.close();}
   roomResult='';sendGateAt=0;
  }
  networkRace=r;if(r)serverOffset=r.serverNow-Date.now();syncRoomUI();
 }
 function join(){
  stopRoom();sim.leaveRace();roomName=$('room').value.trim().toUpperCase();if(!roomName)return;
  $('join-btn').disabled=true;
  roomClient=window.connectCityRoom({room:roomName,name:$('driver').value.trim()||'Driver',model:String(model),
   onTraffic(list,trafficClock){if(!list)return;if(Number.isFinite(trafficClock))sim.clock=trafficClock;trafficSnapshot=list;if(!sim.sharedTraffic){sim.sharedTraffic=true;sim.traffic=list.map(p=>({...p}));}},
   onPeers(list){const live=new Set();for(const peer of list){live.add(peer.id);const old=remote.get(peer.id);remote.set(peer.id,{...peer,shown:old?.shown||{x:peer.x,z:peer.z,heading:peer.yaw}});}for(const id of remote.keys())if(!live.has(id))remote.delete(id);},
   onRace:setNetRace,onStatus(status){$('network').textContent=status;
    if(status.startsWith('Connected')){connected=true;$('join-btn').disabled=false;syncRoomUI();message('Joined '+roomName);}
    if(status.startsWith('Multiplayer unavailable')){connected=false;roomClient=null;remote.clear();localStreets();$('join-btn').disabled=false;syncRoomUI();$('network').textContent=status+' · Open the shared city server to play with friends.';}
   }});
 }
 $('join').onsubmit=e=>{e.preventDefault();join();};
 $('disconnect').onclick=()=>{stopRoom();$('network').textContent='You left the room.';$('invite-address').hidden=true;};

 $('invite').onclick=async()=>{const url=new URL('city.html',inviteOrigin+location.pathname);url.searchParams.set('room',roomName);const href=url.href;$('invite-address').hidden=false;$('invite-address').textContent=href;try{await navigator.clipboard.writeText(href);$('network').textContent='Room link copied.';}catch{$('network').textContent='Share this link with the other driver.';}};
 $('enter').onclick=async()=>{
  const i=Number($('route').value);
  if(connected){await roomClient.startRace(i);return;}
  activities.cancelFare();soloResult=false;sim.startRace(i);menu.close();resetCamera();syncRoomUI();
 };
 async function freeDrive(){const entry=netEntry();if(entry&&!entry.finishedAt&&connected){if(!await roomClient.withdrawRace())return;}sim.leaveRace();syncRoomUI();menu.close();message('Free drive');}
 $('abandon').onclick=freeDrive;$('drive').onclick=freeDrive;
 if(params.get('room'))openDialog(menu);
 function netEntry(){return networkRace?.entrants.find(e=>e.id===networkRace.selfId&&!e.withdrawn);}
 function raceIndex(){return netEntry()&&!netEntry().finishedAt?networkRace.routeIndex:sim.race?.routeIndex;}
 function target(){let r=raceIndex();if(r===undefined||netEntry()?.finishedAt)return activities.fare?.target||waypoint;let n=networkRace?netEntry()?.next:sim.race?.checkpoint;return routes[r]?.points[n]||waypoint;}
 function formatTime(s){return Math.floor(s/60)+':'+(s%60).toFixed(1).padStart(4,'0');}
 function racePanel(){
  const r=sim.race,net=networkRace,entry=netEntry();let signal=performance.now()<toastUntil?toastText:'';
  $('event').hidden=!r&&!net&&!waypoint&&!activities.fare;
  if(net&&(!activities.fare||entry&&!entry.finishedAt)){const since=(Date.now()+serverOffset-net.startAt)/1000;
   $('event-name').textContent=routes[net.routeIndex].name;
   const ranked=net.entrants.filter(e=>!e.withdrawn).sort((a,b)=>(b.next-a.next)||((a.finishedAt||Infinity)-(b.finishedAt||Infinity)));
   $('event-progress').textContent=!entry?(ranked.length?'Spectating · '+ranked[0].name+' leads':'Free drive'):entry.finishedAt?'Finished · P'+(1+ranked.indexOf(entry))+' · '+formatTime((entry.finishedAt-net.startAt)/1000):'Room race · Gate '+Math.min(entry.next+1,routes[net.routeIndex].points.length)+' / '+routes[net.routeIndex].points.length;
   if(entry&&since<0)signal=String(Math.ceil(-since));
   if(entry?.finishedAt&&roomResult!==net.id){roomResult=net.id;message('Finish!');}
  }else if(r){$('event-name').textContent=routes[r.routeIndex].name;
   $('event-progress').textContent=r.phase==='finished'?'Finished · P'+r.place+' of '+r.total+' · '+formatTime(r.finishTime??r.time):'P'+r.place+' / '+r.total+' · Gate '+Math.min(r.checkpoint+1,routes[r.routeIndex].points.length)+' / '+routes[r.routeIndex].points.length+' · '+formatTime(r.time);
   if(r.phase==='countdown')signal=String(Math.max(1,Math.ceil(r.countdown)));
   if(r.phase==='finished'&&!soloResult){soloResult=true;message('Finish!');}
  }else if(activities.fare){
   const f=activities.fare,d=Math.hypot(sim.player.x-f.target.x,sim.player.z-f.target.z);
   $('event-name').textContent=(f.stage==='pickup'?'Pickup · ':'Drop-off · ')+f.label;
   $('event-progress').textContent=d<7?'Stop at the curb':Math.round(d)+' m · $'+f.reward+' fare';
  }else if(waypoint){$('event-name').textContent='Waypoint';$('event-progress').textContent=Math.round(Math.hypot(sim.player.x-waypoint.x,sim.player.z-waypoint.z))+' m away';}
  $('signal').textContent=signal;
 }
 function mapCoord(x,size){return (x+460)/920*size;}
 function drawMap(canvas,large){
  const size=canvas.width,ctx=canvas.getContext('2d'),p=sim.player;
  const at=n=>mapCoord(n,size);
  ctx.fillStyle='#29383b';ctx.fillRect(0,0,size,size);ctx.fillStyle='#23515f';ctx.fillRect(0,0,at(-425),size);
  ctx.fillStyle='#496150';ctx.fillRect(at(-390),0,size-at(-390),at(-415));
  if(large){ctx.fillStyle='#415153';for(const b of world.solids)ctx.fillRect(at(b.minX),at(b.minZ),at(b.maxX)-at(b.minX),at(b.maxZ)-at(b.minZ));}
  ctx.strokeStyle='#758184';ctx.lineWidth=large?3:1.1;ctx.beginPath();for(let i=-400;i<=400;i+=100){ctx.moveTo(at(i),at(-410));ctx.lineTo(at(i),at(410));ctx.moveTo(at(-410),at(i));ctx.lineTo(at(410),at(i));}ctx.stroke();
  function dot(x,z,color,r){ctx.fillStyle=color;ctx.beginPath();ctx.arc(at(x),at(z),r,0,Math.PI*2);ctx.fill();}
  const index=raceIndex(),dest=target();
  if(index!==undefined){const route=routes[index];ctx.strokeStyle='#ffc169';ctx.lineWidth=large?4:2;ctx.beginPath();ctx.moveTo(at(route.start.x),at(route.start.z));for(const g of route.points)ctx.lineTo(at(g.x),at(g.z));ctx.stroke();}
  if(dest&&index===undefined){const line=activities.pathTo(p,dest);ctx.strokeStyle='#e8b755';ctx.lineWidth=large?3:1.7;ctx.beginPath();line.forEach((q,i)=>{if(i===0)ctx.moveTo(at(q.x),at(q.z));else ctx.lineTo(at(q.x),at(q.z));});ctx.stroke();}
  if(dest){dot(dest.x,dest.z,'#ffa43e',large?6:3);ctx.strokeStyle='#ffe2ab';ctx.stroke();}
  if(large){ctx.font='600 12px system-ui';ctx.fillStyle='#e0ebe9';ctx.fillText('PACIFIC',at(-447),at(-370));ctx.fillText('FOOTHILLS',at(-55),at(-418));ctx.fillText('DOWNTOWN',at(150),at(44));ctx.fillText('ARTS DISTRICT',at(-180),at(345));}
  for(const peer of remote.values())dot(peer.x,peer.z,'#40dcea',large?4:2);
  for(const rival of sim.rivals)dot(rival.x,rival.z,'#ff9d74',large?3:1.6);
  ctx.save();ctx.translate(at(p.x),at(p.z));ctx.rotate(-p.heading);const r=large?9:6;ctx.beginPath();ctx.moveTo(0,r);ctx.lineTo(-r*.63,-r*.73);ctx.lineTo(0,-r*.38);ctx.lineTo(r*.63,-r*.73);ctx.closePath();ctx.fillStyle='white';ctx.fill();ctx.strokeStyle='#163a46';ctx.lineWidth=1;ctx.stroke();ctx.restore();
 }
 $('bigmap').onclick=e=>{const b=e.currentTarget.getBoundingClientRect(),x=(e.clientX-b.left)/b.width*920-460,z=(e.clientY-b.top)/b.height*920-460;
  const clamp=v=>T.MathUtils.clamp(v,-400,400),gx=clamp(Math.round(x/100)*100),gz=clamp(Math.round(z/100)*100);
  waypoint=Math.abs(gx-x)<Math.abs(gz-z)?{x:gx,z:clamp(z)}:{x:clamp(x),z:gz};drawMap($('bigmap'),true);
 };
 $('clear-waypoint').onclick=()=>{waypoint=null;drawMap($('bigmap'),true);};
 const gate=new T.Group(),gateMat=new T.MeshBasicMaterial({color:0xffae46,transparent:true,opacity:.75,depthWrite:false});
 const ring=new T.Mesh(new T.RingGeometry(5.3,5.8,64),new T.MeshBasicMaterial({color:0xffb44b,side:T.DoubleSide,transparent:true,opacity:.85}));ring.rotation.x=-Math.PI/2;ring.position.y=.12;gate.add(ring);
 const arrow=new T.Mesh(new T.ConeGeometry(1.05,1.9,4),gateMat);arrow.rotation.z=Math.PI;arrow.position.y=5;gate.add(arrow);scene.add(gate);
 function nameplate(text){
  const c=document.createElement('canvas');c.width=256;c.height=48;const g=c.getContext('2d');g.fillStyle='#18242ddf';g.fillRect(0,0,256,48);g.fillStyle='#e8fffb';g.font='bold 24px system-ui';g.textAlign='center';g.fillText(text,128,33,245);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;const spr=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false}));spr.position.y=2.9;spr.scale.set(4.8,.9,1);return spr;
 }
 const warmed=new Set();
 function other(key,id,p,dt,color,label){
  warmed.add(key);let car=actors.get(key);
  const distance=Math.hypot(sim.player.x-p.x,sim.player.z-p.z);
  if(distance>130){if(car)car.group.visible=false;return;}
  if(car&&car.id!==id){scene.remove(car.group);actors.delete(key);car=null;}
  if(!car){car=vehicle(id,color,key.startsWith('traffic'));actors.set(key,car);if(label){car.tag=nameplate(label);car.group.add(car.tag);}}
  car.group.visible=true;applyPose(car,p,dt);
 }
 function renderOthers(dt){
  warmed.clear();
  sim.traffic.forEach((p,i)=>{const id=kinds.indexOf(p.kind);other('traffic'+i,id,p,dt,[0x537285,0xaaa294,0x493e42,0x742e22][id]);});
  sim.rivals.forEach((p,i)=>{const id=kinds.indexOf(p.kind);other('rival'+i,id,p,dt,colors[id]);});
  for(const [id,p] of remote){const shown=p.shown,t=1-Math.exp(-15*dt);
   if(Math.hypot(shown.x-p.x,shown.z-p.z)>22){shown.x=p.x;shown.z=p.z;}else{shown.x+=(p.x-shown.x)*t;shown.z+=(p.z-shown.z)*t;}
   shown.heading+=Math.atan2(Math.sin(p.yaw-shown.heading),Math.cos(p.yaw-shown.heading))*t;shown.speed=p.speed;
   const m=Number(p.model);other('peer'+id,m,shown,dt,colors[m],p.name);
  }
  for(const [key,car] of actors)if(!warmed.has(key)){scene.remove(car.group);if(car.tag){car.tag.material.map.dispose();car.tag.material.dispose();}actors.delete(key);}
 }
 function frame(){
  requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.09),p=sim.player,now=Date.now()+serverOffset,entry=netEntry();
  const frozen=!!(entry&&!entry.finishedAt&&networkRace.startAt>now);
  if(connected&&trafficSnapshot){const alpha=1-Math.exp(-16*dt);sim.traffic.forEach((p,i)=>{const next=trafficSnapshot[i];if(!next)return;p.x+=(next.x-p.x)*alpha;p.z+=(next.z-p.z)*alpha;p.heading+=Math.atan2(Math.sin(next.heading-p.heading),Math.cos(next.heading-p.heading))*alpha;p.speed=next.speed;p.wheelSpin=next.wheelSpin;p.steer=next.steer;p.roll=next.roll;});}
  if(!activeDialog()||connected)sim.update(dt,activeDialog()?{}:driveInput(),frozen);
  if(connected){roomClient.sendPose({x:p.x,z:p.z,yaw:p.heading,speed:p.speed});
   const next=networkRace&&routes[networkRace.routeIndex].points[entry?.next];
   if(entry&&!entry.finishedAt&&!frozen&&next&&performance.now()>sendGateAt&&Math.hypot(p.x-next.x,p.z-next.z)<15){sendGateAt=performance.now()+550;roomClient.checkpoint(entry.next);}
  }
  if(activities.fare&&!activeDialog()){const info=activities.update(p,dt);if(info){message(info);showLedger();}}
  applyPose(currentCar,p,dt);renderOthers(dt);animateCamera(p,dt);
  const dest=target();gate.visible=!!dest;if(dest){gate.position.set(dest.x,0,dest.z);arrow.position.y=4.8+Math.sin(performance.now()*.003)*.38;
   if(dest===waypoint&&Math.hypot(p.x-dest.x,p.z-dest.z)<7){waypoint=null;message('Waypoint reached');}}
  if(gain){gain.gain.setTargetAtTime((sound && !activeDialog()) ? .022 : 0,audio.currentTime,.12);engine.frequency.setTargetAtTime(32+(Math.abs(p.speed)%9)*5+Math.abs(p.speed)*.68,audio.currentTime,.08);}
  if(performance.now()-lastHud>100){lastHud=performance.now();world.updateSignals(sim.clock);$('speed').textContent=Math.round(Math.abs(p.speed)*3.6);$('gear').textContent=p.speed<-.2?'R':p.speed<.4?'N':Math.min(7,Math.floor(p.speed/8)+1);$('district').textContent=district(p)+(connected?' · '+(remote.size+1)+' online':'');drawMap($('mini'),false);if(atlas.open)drawMap($('bigmap'),true);racePanel();}
  renderer.render(scene,camera);
 }
 function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
 addEventListener('resize',resize);resize();syncRoomUI();$('boot').hidden=true;frame();
})();
