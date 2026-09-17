import { run } from './game.mjs';

// Open the co-op lobby with ICE disabled so every peer stays on the local relay.
export const localLobby = tab => run(tab, () => { const read = coopReadOptions; coopReadOptions = () => ({ ...read(), iceServers: [] }); coopOpen(); });

// Control unavailable signaling/ICE without relying on a real outage or wall-clock delays.
export async function installNetworkDoubles(page) {
  await run(page, () => {
    clearInterval(coop.wireTimer);
    const timers=new Map(),sockets=[],peers=[];
    let nextId=100000,now=0;
    window.setTimeout=(fn,ms,...args)=>{const id=++nextId;timers.set(id,{at:now+ms,fn:()=>fn(...args)});return id;};
    window.clearTimeout=id=>timers.delete(id);
    window.WebSocket=class {
      constructor(){this.readyState=0;sockets.push(this);}
      send(){}
      close(){this.readyState=3;this.onclose?.();}
      open(){this.readyState=1;return this.onmessage({data:JSON.stringify({type:'OPEN'})});}
    };
    window.RTCPeerConnection=class {
      constructor(){this.connectionState='new';peers.push(this);}
      createDataChannel(label){return {label,readyState:'connecting',close(){this.readyState='closed';this.onclose?.();},send(){}};}
      async createOffer(){return {type:'offer',sdp:'test'};}
      async setLocalDescription(){}
      close(){this.connectionState='closed';this.onconnectionstatechange?.();}
    };
    window.__network={timers,sockets,peers,async advance(ms){
      const end=now+ms;
      for(let n=0;n<1000;n++){
        const next=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
        if(!next)break;
        now=next[1].at;timers.delete(next[0]);next[1].fn();
        for(let i=0;i<10;i++)await Promise.resolve();
      }
      now=end;
    }};
  });
}

// PeerJS-compatible signaling only; browser-to-browser data still travels over native WebRTC.
export async function mockSignaling(...contexts) {
  const sockets=new Map();
  for(const context of contexts) await context.routeWebSocket('wss://0.peerjs.com/peerjs*', socket => {
    const id=new URL(socket.url()).searchParams.get('id');
    sockets.set(id,socket);
    socket.onMessage(raw => {
      const message=JSON.parse(raw);
      if(message.type==='HEARTBEAT')return;
      const target=sockets.get(message.dst);
      if(target)target.send(JSON.stringify({...message,src:id}));
      else socket.send(JSON.stringify({type:'EXPIRE',src:message.dst}));
    });
    socket.onClose(()=>{if(sockets.get(id)===socket)sockets.delete(id);});
    socket.send(JSON.stringify({type:'OPEN'}));
  });
}
