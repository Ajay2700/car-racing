/* Taxi dispatch and street navigation for the city's 100 m two-way street grid. */
(function (root) {
  'use strict';

  const stop = (label, x, z) => ({label, x, z});
  const trips = [
    {pickup:stop('Pacific waterfront · Ocean Boulevard', -394, -285), dropoff:stop('Sunset district · Juniper Street', -46, -94), reward:24},
    {pickup:stop('Sunset district · Civic Avenue', 6, -54), dropoff:stop('Downtown · Broadway', 294, 36), reward:22},
    {pickup:stop('Downtown · Alameda Avenue', 206, 158), dropoff:stop('Arts district · Pacific Street', -155, 294), reward:29},
    {pickup:stop('Arts district · Civic Avenue', -6, 262), dropoff:stop('Canyon foothills · Hillside Drive', -241, -306), reward:36}
  ];
  const saveKey = 'car-racing.city.taxi.v1';
  const gridSize = 100, extent = 400;
  const clamp = value => Math.min(extent, Math.max(-extent, value));
  const nearestStreet = value => clamp(Math.round(value / gridSize) * gridSize);
  const validPoint = point => point && Number.isFinite(point.x) && Number.isFinite(point.z);
  const distance = (a,b) => Math.hypot(b.x-a.x,b.z-a.z);
  const samePoint = (a,b) => a.x===b.x && a.z===b.z;
  const onAvenue = point => point.x===nearestStreet(point.x);
  const onStreet = point => point.z===nearestStreet(point.z);

  function snapToRoad(point) {
    const x=clamp(point.x), z=clamp(point.z), avenue=nearestStreet(x), street=nearestStreet(z);
    return Math.abs(x-avenue)<Math.abs(z-street)?{x:avenue,z}:{x,z:street};
  }

  function adjacentJunctions(point) {
    if(onAvenue(point)&&onStreet(point))return [point];
    const alongZ=onAvenue(point);
    const axis=alongZ?point.z:point.x;
    const lo=Math.floor(axis/gridSize)*gridSize, hi=lo+gridSize;
    return [lo,hi].map(n=>alongZ?{x:point.x,z:n}:{x:n,z:point.z});
  }

  function simplify(points) {
    const path=[];
    for(const point of points){
      if(path.length && samePoint(path[path.length-1],point))continue;
      if(path.length>=2){
        const a=path[path.length-2],b=path[path.length-1];
        // Preserve a turnaround when the point of interest lies behind a junction.
        if((a.x===b.x && b.x===point.x && (b.z-a.z)*(point.z-b.z)>=0) ||
           (a.z===b.z && b.z===point.z && (b.x-a.x)*(point.x-b.x)>=0))path.pop();
      }
      path.push({x:point.x,z:point.z});
    }
    return path;
  }

  function load(storage) {
    try {
      const value=JSON.parse(storage?.getItem(saveKey));
      if(Number.isSafeInteger(value?.completed) && value.completed>=0 &&
         Number.isSafeInteger(value.earnings) && value.earnings>=0 &&
         Number.isInteger(value.next) && value.next>=0 && value.next<trips.length)return value;
    } catch { /* Play continues in memory when browser storage is unavailable. */ }
    return null;
  }

  class CityActivities {
    constructor(storage) {
      if(storage===undefined) {
        try { storage=root.localStorage; } catch { storage=null; }
      }
      this.storage=storage;
      const record=load(storage);
      this.completed=record?.completed??0;
      this.earnings=record?.earnings??0;
      this.next=record?.next??null;
      this.fare=null;
      this.tripIndex=null;
      this.stoppedTime=0;
    }

    beginFare(player) {
      if(this.fare)return this.fare;
      let index=this.next??0;
      if(this.next===null && validPoint(player)){
        for(let i=1;i<trips.length;i++)if(distance(player,trips[i].pickup)<distance(player,trips[index].pickup))index=i;
      }
      this.tripIndex=index;
      const trip=trips[index];
      this.stoppedTime=0;
      this.fare={stage:'pickup',target:{x:trip.pickup.x,z:trip.pickup.z},label:trip.pickup.label,reward:trip.reward};
      return this.fare;
    }

    cancelFare() {
      this.fare=null;
      this.tripIndex=null;
      this.stoppedTime=0;
    }

    update(player,dt) {
      if(!this.fare)return null;
      if(!validPoint(player) || !Number.isFinite(player.speed) || Math.abs(player.speed)>.35 || distance(player,this.fare.target)>6){
        this.stoppedTime=0;
        return null;
      }
      if(!Number.isFinite(dt) || dt<=0)return null;
      this.stoppedTime+=Math.min(dt,.25);
      if(this.stoppedTime+1e-8<.8)return null;
      this.stoppedTime=0;
      const trip=trips[this.tripIndex];
      if(this.fare.stage==='pickup'){
        this.fare={stage:'dropoff',target:{x:trip.dropoff.x,z:trip.dropoff.z},label:trip.dropoff.label,reward:trip.reward};
        return 'Passenger aboard · '+trip.dropoff.label;
      }

      const record=load(this.storage);
      this.completed=Math.max(this.completed,record?.completed??0)+1;
      this.earnings=Math.max(this.earnings,record?.earnings??0)+trip.reward;
      this.next=(this.tripIndex+1)%trips.length;
      try { this.storage?.setItem(saveKey,JSON.stringify({completed:this.completed,earnings:this.earnings,next:this.next})); } catch { /* Counters remain available for this session. */ }
      this.cancelFare();
      return 'Fare complete · +$'+trip.reward;
    }

    pathTo(player,target) {
      if(!validPoint(player) || !validPoint(target))return [];
      const start=snapToRoad(player),end=snapToRoad(target);
      if((onAvenue(start) && start.x===end.x)||(onStreet(start) && start.z===end.z)){
        return simplify([player,start,end,target]);
      }
      let best=[],bestLength=Infinity;
      // An interior street point has two exits. An optimal grid path between any
      // two junctions can use either axis first and always has Manhattan length.
      for(const a of adjacentJunctions(start))for(const b of adjacentJunctions(end)){
        const length=distance(start,a)+Math.abs(b.x-a.x)+Math.abs(b.z-a.z)+distance(b,end);
        if(length>bestLength)continue;
        for(const turn of [{x:a.x,z:b.z},{x:b.x,z:a.z}]){
          const path=simplify([player,start,a,turn,b,end,target]);
          if(length<bestLength || path.length<best.length){
            best=path;bestLength=length;
          }
        }
      }
      return best;
    }
  }

  if(typeof module!=='undefined'&&module.exports)module.exports=CityActivities;
  else root.CityActivities=CityActivities;
})(globalThis);
