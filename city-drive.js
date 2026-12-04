(function (root) {
  'use strict';
  const routes = typeof module !== 'undefined' && module.exports
    ? require('./city-routes.js') : root.CITY_ROUTES;
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const damp = (a,b,rate,dt) => b + (a-b)*Math.exp(-rate*dt);
  const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  const mix = (a,b,t) => ({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  const angleBetween = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
  const angleDiff = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const dtFixed = 1/120, checkpointRadius = 13;
  const kinds = ['coupe','hatch','utility','sport'];
  const handling = {
    coupe: {power:9.9, top:67, brake:15.2, wheelbase:2.82, wheel:.35, grip:8.9, lean:.74},
    sport: {power:10.6, top:74, brake:16, wheelbase:2.83, wheel:.34, grip:9.3, lean:.68},
    hatch: {power:8.3, top:54, brake:13.7, wheelbase:2.51, wheel:.334, grip:8.3, lean:.86},
    utility: {power:7.1, top:47, brake:12.4, wheelbase:2.45, wheel:.39, grip:7.0, lean:1.18}
  };
  function makeCar(kind) {
    return {kind,x:0,z:0,heading:0,speed:0,steer:0,roll:0,pitch:0,wheelSpin:0};
  }
  function gridPose(route,slot) {
    const heading=angleBetween(route.start,route.points[0]);
    const side=slot%2===0?-2.25:2.25, back=-Math.floor(slot/2)*6.4;
    return {
      x:route.start.x+Math.cos(heading)*side+Math.sin(heading)*back,
      z:route.start.z-Math.sin(heading)*side+Math.cos(heading)*back, heading
    };
  }
  function gateCrossed(a,b,gate) {
    const dx=b.x-a.x,dz=b.z-a.z,denom=dx*dx+dz*dz;
    const t=denom?clamp(((gate.x-a.x)*dx+(gate.z-a.z)*dz)/denom,0,1):0;
    return Math.hypot(a.x+t*dx-gate.x,a.z+t*dz-gate.z)<=checkpointRadius;
  }

  // Precompute rounded, arc-length-parameterized driving lines. The same line can
  // then be sampled at a lane offset for different rivals and traffic cars.
  function buildPath(nodes,closed) {
    const points=[];
    function append(p) {
      const previous=points[points.length-1], length=previous?distance(previous,p):0;
      if(!previous || length>.001)points.push({...p,d:previous?previous.d+length:0});
    }
    for(let i=0;i<nodes.length;i++){
      const b=nodes[i];
      if(!closed && (i===0 || i===nodes.length-1)){append(b);continue;}
      const a=nodes[(i+nodes.length-1)%nodes.length],c=nodes[(i+1)%nodes.length];
      const trim=Math.min(8,distance(a,b)*.3,distance(b,c)*.3);
      const enter=mix(b,a,trim/distance(a,b)),exit=mix(b,c,trim/distance(b,c));
      for(let j=0;j<=12;j++){const t=j/12;append(mix(mix(enter,b,t),mix(b,exit,t),t));}
    }
    if(closed)append(points[0]);
    return {points,length:points[points.length-1].d,closed};
  }
  function pathPose(path,d,lane) {
    const pts=path.points;
    if(path.closed)d=(d%path.length+path.length)%path.length;
    let lo=0,hi=pts.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(pts[mid].d<=d)lo=mid;else hi=mid;}
    const a=pts[lo],b=pts[hi],span=b.d-a.d;
    const t=(d-a.d)/span,dx=(b.x-a.x)/span,dz=(b.z-a.z)/span;
    return {x:a.x+t*(b.x-a.x)+lane*dz,z:a.z+t*(b.z-a.z)-lane*dx,heading:Math.atan2(dx,dz)};
  }
  const raceLines=routes.map(r=>buildPath([r.start,...r.points],false));
  const trafficLoops=[
    [[-400,-300],[0,-300],[0,-200],[-200,-200],[-200,300],[-400,300]],
    [[300,300],[300,-300],[100,-300],[100,300]],
    [[-300,-100],[100,-100],[100,-200],[400,-200],[400,100],[-300,100]],
    [[-400,0],[-400,400],[200,400],[200,200],[-100,200],[-100,0]],
    [[-300,-400],[-300,-200],[0,-200],[0,0],[300,0],[300,-400]],
    [[400,400],[400,-100],[200,-100],[200,100],[0,100],[0,400]]
  ].map(loop=>buildPath(loop.map(([x,z])=>({x,z})),true));

  class CityDrive {
    constructor({solids=[],car='sport'}={}) {
      this.solids=solids;
      this.routes=routes;
      this.player=makeCar(handling[car]?car:'sport');
      this.clock=0;this.accumulator=0;this.race=null;this.rivals=[];
      this.traffic=Array.from({length:12},(_,i)=>{
        const path=trafficLoops[i%trafficLoops.length], d=path.length*((.23+i*.387)%1);
        const c=makeCar(kinds[(i*7+1)%kinds.length]);
        return Object.assign(c,pathPose(path,d,-3.2),{path,d,lane:-3.2,cruise:10.1+(i%5)*1.1,speed:10,signal:null});
      });
      this.spawn(-302.5,-360,0);
    }
    setCar(kind){if(handling[kind])this.player.kind=kind;}
    spawn(x,z,heading=0) {
      if(![x,z,heading].every(Number.isFinite))return;
      Object.assign(this.player,makeCar(this.player.kind),{x:clamp(x,-445,445),z:clamp(z,-445,445),heading});
      this.sideSpeed=0;this.steering=0;this.yawRate=0;this.reverseHold=0;
      this.reversing=false;this.impactCooldown=0;
    }
    spawnOnGrid(routeIndex,slot=0) {
      const route=routes[routeIndex];if(!route)return;
      const pose=gridPose(route,Math.max(0,Math.floor(slot)));
      this.spawn(pose.x,pose.z,pose.heading);
    }
    reset() {
      if(this.race?.phase==='finished')this.leaveRace();
      const p=this.player,road=n=>clamp(Math.round(n/100)*100,-400,400);
      const snapX=road(p.x),snapZ=road(p.z),dx=Math.abs(snapX-p.x),dz=Math.abs(snapZ-p.z);
      const alongZ=dx===dz?Math.abs(Math.cos(p.heading))>=Math.abs(Math.sin(p.heading)):dx<dz;
      const heading=alongZ?(Math.cos(p.heading)>=0?0:Math.PI):(Math.sin(p.heading)>=0?Math.PI/2:-Math.PI/2);
      const x=alongZ?snapX-3.2*Math.cos(heading):clamp(p.x,-400,400);
      const z=alongZ?clamp(p.z,-400,400):snapZ+3.2*Math.sin(heading);
      this.spawn(x,z,heading);
    }
    leaveRace(){this.race=null;this.rivals=[];}
    startRace(routeIndex=0){
      if(!routes[routeIndex])return false;
      this.spawnOnGrid(routeIndex,3);
      const path=raceLines[routeIndex];
      this.rivals=[0,1,2].map((slot)=>{
        const p=gridPose(routes[routeIndex],slot),c=makeCar(kinds[(slot+routeIndex)%kinds.length]);
        return Object.assign(c,p,{d:-Math.floor(slot/2)*6.4,lane:slot%2===0?-2.25:2.25,
          path,cruise:25.4+slot*2.1,checkpoint:0,finishTime:null});
      });
      this.race={phase:'countdown',routeIndex,countdown:3,time:0,checkpoint:0,place:4,total:4,finishTime:null};
      return true;
    }
    update(dt,input={},frozen=false) {
      if(!(dt>0)||!Number.isFinite(dt))return;
      this.accumulator+=Math.min(dt,.25);
      while(this.accumulator+1e-9>=dtFixed){
        this.step(dtFixed,input,frozen);
        this.accumulator=Math.max(0,this.accumulator-dtFixed);
      }
    }
    step(dt,input,frozen){
      this.clock+=dt;
      if(!this.sharedTraffic)for(const car of this.traffic)this.advanceNPC(car,dt,false);
      const race=this.race;
      if(race?.phase==='countdown'){
        race.countdown=Math.max(0,race.countdown-dt);
        if(race.countdown<1e-8){race.countdown=0;race.phase='racing';}
        return;
      }
      if(frozen || race?.phase==='finished')return;
      const previous={x:this.player.x,z:this.player.z};
      this.drive(dt,input);
      this.resolveTraffic();
      if(!race)return;
      race.time+=dt;
      for(const car of this.rivals)this.advanceNPC(car,dt,true);
      const route=routes[race.routeIndex],p=this.player;
      if(gateCrossed(previous,p,route.points[race.checkpoint]))race.checkpoint++;
      const finished=race.checkpoint===route.points.length;
      const remaining=finished?0:distance(p,route.points[race.checkpoint]);
      race.place=1+this.rivals.filter(c=>{
        if(c.finishTime!==null)return true;
        return c.checkpoint>race.checkpoint || (c.checkpoint===race.checkpoint &&
          distance(c,route.points[race.checkpoint])<remaining);
      }).length;
      if(finished){
        race.phase='finished';race.finishTime=race.time;
        p.speed=0;this.sideSpeed=0;
      }
    }
    drive(dt,input){
      const p=this.player,h=handling[p.kind];
      const throttle=clamp(Number(input.throttle)||0,0,1),brake=clamp(Number(input.brake)||0,0,1);
      const steer=clamp(Number(input.steer)||0,-1,1),handbrake=!!input.handbrake;
      const speed0=p.speed,absSpeed=Math.abs(speed0);
      const onStreet=Math.min(Math.abs(p.x-clamp(Math.round(p.x/100)*100,-400,400)),
        Math.abs(p.z-clamp(Math.round(p.z/100)*100,-400,400)))<=9;
      const grip=h.grip*(onStreet?1:.73);
      if(throttle>0 || !brake){this.reverseHold=0;this.reversing=false;}
      else if(absSpeed<.12){this.reverseHold+=dt;if(this.reverseHold>.32)this.reversing=true;}
      let acceleration=0;
      if(throttle>0)acceleration+=throttle*(p.speed<-.10?h.brake:h.power*(1-.67*clamp(absSpeed/h.top,0,1)));
      if(brake>0)acceleration-=brake*(this.reversing?h.power*.44:p.speed>.02?h.brake:0);
      if(handbrake && absSpeed>.04)acceleration-=Math.sign(p.speed)*5.6;
      p.speed=clamp(speed0+acceleration*dt,-9.6,h.top);
      if(brake&&!this.reversing&&speed0>0 && p.speed<0)p.speed=0;
      if(handbrake && !throttle && !this.reversing && Math.sign(speed0)!==Math.sign(p.speed))p.speed=0;
      const drag=(.30+(onStreet?.00092:.0034)*p.speed*p.speed+(onStreet?0:2.0))*dt;
      p.speed=Math.sign(p.speed)*Math.max(0,Math.abs(p.speed)-drag);
      const speed=Math.abs(p.speed),lock=.57/(1+.043*speed);
      this.steering=damp(this.steering,steer,steer===0?6.2:4.5,dt);
      p.steer=this.steering*lock;
      const maxYaw=(handbrake?1.14:.38)+grip/(speed+5);
      const desired=clamp(p.speed*Math.tan(p.steer)/h.wheelbase,-maxYaw,maxYaw);
      this.yawRate=damp(this.yawRate,desired*(handbrake?1.14:1),handbrake?4.2:6.8,dt);
      // Inertial lateral velocity changes as the chassis rotates underneath it.
      this.sideSpeed-=this.yawRate*p.speed*dt;
      this.sideSpeed=damp(this.sideSpeed,0,grip*(handbrake?.24:1),dt);
      p.heading=angleDiff(p.heading+this.yawRate*dt,0);
      const vx=Math.sin(p.heading)*p.speed+Math.cos(p.heading)*this.sideSpeed;
      const vz=Math.cos(p.heading)*p.speed-Math.sin(p.heading)*this.sideSpeed;
      p.x+=vx*dt;p.z+=vz*dt;
      this.impactCooldown=Math.max(0,this.impactCooldown-dt);
      this.resolveWorld();
      p.wheelSpin=(p.wheelSpin+p.speed*dt/h.wheel)%(2*Math.PI);
      p.roll=damp(p.roll,clamp(this.yawRate*p.speed*.005*h.lean,-.12,.12),5.3,dt);
      p.pitch=damp(p.pitch,clamp((p.speed-speed0)/dt*.0027,-.062,.036),5.7,dt);
    }
    contact(nx,nz,depth,otherVX=0,otherVZ=0){
      const p=this.player,s=Math.sin(p.heading),c=Math.cos(p.heading);
      p.x+=nx*depth;p.z+=nz*depth;
      const vx=s*p.speed+c*this.sideSpeed,vz=c*p.speed-s*this.sideSpeed;
      const toward=(vx-otherVX)*nx+(vz-otherVZ)*nz;
      if(toward>=0)return;
      const impulse=-toward*(this.impactCooldown>0?1:1.08);
      p.speed+=impulse*(s*nx+c*nz);
      this.sideSpeed+=impulse*(c*nx-s*nz);
      if(-toward>3)this.impactCooldown=.22;
    }
    resolveWorld(){
      const p=this.player;
      // Two round-ended contact volumes catch a nose or tail striking a building at an angle.
      const fx=Math.sin(p.heading),fz=Math.cos(p.heading),radius=1.02;
      for(const depth of [-1.15,1.15]){
        let x=p.x+depth*fx,z=p.z+depth*fz;
        for(const box of this.solids){
          if(x<box.minX-radius || x>box.maxX+radius || z<box.minZ-radius || z>box.maxZ+radius)continue;
          const dx=x-clamp(x,box.minX,box.maxX),dz=z-clamp(z,box.minZ,box.maxZ);
          const length=Math.hypot(dx,dz);
          if(length>=radius)continue;
          if(length>1e-5)this.contact(dx/length,dz/length,radius-length);
          else{
            const edges=[x-box.minX,box.maxX-x,z-box.minZ,box.maxZ-z],d=Math.min(...edges),i=edges.indexOf(d);
            this.contact([-1,1,0,0][i],[0,0,-1,1][i],radius+d);
          }
          x=p.x+depth*fx;z=p.z+depth*fz;
        }
        const edge=448-radius;
        if(Math.abs(x)>edge)this.contact(-Math.sign(x),0,Math.abs(x)-edge);
        if(Math.abs(z)>edge)this.contact(0,-Math.sign(z),Math.abs(z)-edge);
      }
    }
    resolveTraffic(){
      const p=this.player;
      // An inexpensive longitudinal capsule provides bumper and side contacts without lane snapping.
      const fx=Math.sin(p.heading),fz=Math.cos(p.heading);
      for(const car of [...this.traffic,...this.rivals]){
        if(Math.abs(car.x-p.x)>5 || Math.abs(car.z-p.z)>5)continue;
        const cx=Math.sin(car.heading),cz=Math.cos(car.heading);
        for(const end of [-1.05,1.05]){
          const x=p.x+fx*end,z=p.z+fz*end;
          const along=clamp((x-car.x)*cx+(z-car.z)*cz,-1.1,1.1);
          const dx=x-car.x-cx*along,dz=z-car.z-cz*along,d=Math.hypot(dx,dz);
          if(d<1.91){
            this.contact(d>.001?dx/d:cz,d>.001?dz/d:-cx,1.91-d,cx*car.speed,cz*car.speed);
          }
        }
      }
    }
    advanceNPC(car,dt,racing){
      if(car.finishTime!=null)return;
      // Refresh path previews at 15 Hz; motion and wheel rotation still update at the physics rate.
      car.previewIn=(car.previewIn||0)-dt;
      if(car.previewIn<=0){
        car.previewIn=1/15;
        const look=pathPose(car.path,car.d+Math.max(10,car.speed*.95),car.lane);
        const turn=Math.abs(angleDiff(look.heading,car.heading));
        car.targetSpeed=car.cruise/(1+turn*(racing?.95:.34));
        if(!racing){
          this.trafficSpeed(car);
        }
      }
      car.speed+=clamp(car.targetSpeed-car.speed,-(racing?11:8)*dt,(racing?8.2:2.7)*dt);
      car.d+=car.speed*dt;
      if(racing)car.d=Math.min(car.d,car.path.length);
      else if(car.d>=car.path.length)car.d-=car.path.length;
      const previous={x:car.x,z:car.z},pose=pathPose(car.path,car.d,car.lane);
      const dh=angleDiff(pose.heading,car.heading);
      car.heading=angleDiff(car.heading+dh*(1-Math.exp(-10*dt)),0);
      car.x=pose.x;car.z=pose.z;
      car.steer=clamp(dh*1.1,-.47,.47);car.roll=clamp(dh*.19,-.07,.07);
      car.wheelSpin=(car.wheelSpin+car.speed*dt/handling[car.kind].wheel)%(2*Math.PI);
      if(racing){
        const points=routes[this.race.routeIndex].points;
        if(gateCrossed(previous,car,points[car.checkpoint]))car.checkpoint++;
        if(car.checkpoint===points.length){car.finishTime=this.race.time;car.speed=0;}
      }
    }
    trafficSpeed(car){
      const fx=Math.sin(car.heading),fz=Math.cos(car.heading);
      const vertical=Math.abs(fz)>.93;
      if(vertical || Math.abs(fx)>.93){
        const axis=vertical?car.z:car.x,direction=vertical?Math.sign(fz):Math.sign(fx);
        const crossing=100*(direction>0?Math.ceil(axis/100):Math.floor(axis/100));
        const ahead=Math.abs(crossing-axis);
        const crossX=vertical?Math.round(car.x/100)*100:crossing;
        const crossZ=vertical?crossing:Math.round(car.z/100)*100;
        const cycle=((this.clock+crossX*.013+crossZ*.021)%16+16)%16;
        const green=vertical?cycle<7.5:cycle>=8&&cycle<15.5;
        if(!green && ahead>8.3 && ahead<28){
          car.targetSpeed=Math.min(car.targetSpeed,Math.sqrt(12*Math.max(0,ahead-9.2)));
        }
      }
      // Leave room for slower cars. Crossing traffic clears naturally when the signal changes.
      for(const other of [this.player,...this.traffic]){
        if(other===car)continue;
        const dx=other.x-car.x,dz=other.z-car.z,d=dx*fx+dz*fz;
        if(d<=0 || d>18 || Math.abs(dx*fz-dz*fx)>2.0)continue;
        const sameDirection=Math.cos(car.heading-other.heading)>.70;
        if(sameDirection)car.targetSpeed=Math.min(car.targetSpeed,Math.max(0,(d-5)*1.15+Math.max(0,other.speed)*.65));
      }
    }
  }
  if(typeof module!=='undefined' && module.exports)module.exports=CityDrive;
  else root.CityDrive=CityDrive;
})(globalThis);
