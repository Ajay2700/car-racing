// The game and room API share an origin. Each connection has a private member credential.
window.connectCityRoom = function connectCityRoom({room, name, model, onPeers, onRace, onStatus, onTraffic}) {
  const base = new URL('api/city/', document.baseURI);
  const controller = new AbortController();
  let token, selfId, pendingPose, latest, poseBusy = false, lastVersion = -1;
  let failures = 0, stopped = false, timer, actionQueue = Promise.resolve();

  async function post(action, body) {
    const response = await fetch(new URL(action, base), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && {Authorization: 'Bearer ' + token}) },
      signal: controller.signal,
      body: JSON.stringify(body)
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Room server unavailable');
    }
    return response.json();
  }
  function accept(snapshot) {
    failures=0;
    onTraffic?.(snapshot.traffic,snapshot.trafficClock);
    onPeers?.(snapshot.peers.filter(peer => peer.id !== selfId));
    if (snapshot.raceVersion !== lastVersion) {
      lastVersion = snapshot.raceVersion;
      onRace?.(snapshot.race ? {...snapshot.race, selfId, serverNow: snapshot.serverNow} : null);
    }
  }
  async function readStream() {
    const res = await fetch(new URL('stream', base), {
      headers: {Authorization:'Bearer ' + token}, signal:controller.signal, cache:'no-store'
    });
    if (!res.ok) throw new Error('Room connection expired');
    onStatus?.('Connected to ' + room);
    const reader = res.body.getReader(), decoder = new TextDecoder();
    let buffer = '';
    while (!stopped) {
      const chunk = await reader.read();
      if (chunk.done) throw new Error('Connection interrupted');
      buffer += decoder.decode(chunk.value, {stream:true});
      let end;
      while ((end = buffer.indexOf('\n\n')) >= 0) {
        const event = buffer.slice(0,end);
        buffer = buffer.slice(end + 2);
        if (event.startsWith('data: ')) accept(JSON.parse(event.slice(6)));
      }
    }
  }
  async function join() {
    onStatus?.('Joining room…');
    try {
      const member = await post('join', {room,name,model});
      token = member.token; selfId = member.id; room = member.room;
      timer = setInterval(async () => {
        if (!pendingPose || poseBusy || stopped) return;
        const pose = pendingPose; pendingPose = null; poseBusy = true;
        try { await post('pose',pose); } catch {} finally { poseBusy=false; }
      },100);
      while (!stopped) {
        try { await readStream(); }
        catch (error) {
          if (stopped) break;
          if (error.message.includes('expired') || ++failures > 4) throw error;
          onStatus?.('Reconnecting to ' + room + '…');
          await new Promise(resolve => setTimeout(resolve,failures*700));
        }
      }
    } catch (error) {
      if (!stopped) { onStatus?.('Multiplayer unavailable · ' + error.message); onPeers?.([]); onRace?.(null); }
      leave();
    }
  }
  function event(type, value) {
    if (!token || stopped) return Promise.resolve(false);
    const run = async () => {
      try { await post(type,value); return true; }
      catch (error) { if (!stopped) onStatus?.(error.message); return false; }
    };
    actionQueue = actionQueue.then(run,run);
    return actionQueue;
  }
  function leave() {
    if (stopped) return;
    stopped=true; clearInterval(timer); controller.abort(); window.removeEventListener('pagehide',leave);
    if (token) fetch(new URL('leave',base),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}',keepalive:true}).catch(()=>{});
  }
  window.addEventListener('pagehide',leave);
  join();
  return {
    sendPose(pose){ latest={x:pose.x,z:pose.z,yaw:pose.yaw,speed:pose.speed}; pendingPose=latest; },
    withdrawRace(){ return event('withdraw',{}); },
    startRace(routeIndex){ return event('start',{routeIndex}); },
    checkpoint(index){ return event('checkpoint',{index,pose:latest}); },
    leave
  };
};
