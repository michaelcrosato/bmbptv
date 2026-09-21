import { writeFile } from 'node:fs/promises';
import { test, expect, run, loadGame, combat } from './helpers/game.mjs';
import { localLobby, mockSignaling } from './helpers/network.mjs';

// Delay real data-channel writes rather than replacing WebRTC or feeding fabricated snapshots.
async function delayDataChannels(page) {
  await page.addInitScript(()=>{
    const send=RTCDataChannel.prototype.send;
    const latency=window.__latency={delay:0,jitter:[0,40,-30,25,-40,10],sent:0,delayed:0,dropped:0,reordered:0,lastSent:0};
    RTCDataChannel.prototype.send=function(raw){
      let packet,type;try{packet=JSON.parse(raw);type=packet.t;}catch{}
      const queuedAt=performance.now(),wire=()=>{
        const result=send.call(this,raw),log=window.__movement;
        if(type==='state'&&log?.recording)log.snapshots.push({seq:packet.seq,sentAt:packet.sentAt,queuedAt,wireAt:performance.now(),
          players:packet.players.map(({pid,x,y})=>({pid,x,y}))});
        return result;
      };
      if(!latency.delay||!['state','input','ping','pong'].includes(type))return wire();
      const movement=['state','input'].includes(type),serial=movement?++latency.sent:0;
      if(movement&&serial%11===0){latency.dropped++;return;}
      const jitter=movement?latency.jitter[(serial-1)%latency.jitter.length]:0;
      latency.delayed++;setTimeout(()=>{
        if(this.readyState!=='open')return;
        if(movement){if(serial<latency.lastSent)latency.reordered++;latency.lastSent=Math.max(serial,latency.lastSent);}
        wire();
      },Math.max(0,latency.delay+jitter));
    };
  });
}

for(const delay of [0,120,250])test(`native WebRTC movement stays smooth with ${delay}ms one-way latency, jitter and dropped packets`,async({context,page},info)=>{
  test.setTimeout(90_000);await mockSignaling(context);const guest=await context.newPage(),errors=[];
  for(const tab of [page,guest]){
    tab.on('pageerror',error=>errors.push(error.message));await delayDataChannels(tab);await loadGame(tab,{manual:false});await localLobby(tab);
  }
  await run(page,()=>coopStartConnection('host'));const code=await run(page,()=>coop.code);
  await guest.locator('#coopCode').fill(code);await run(guest,()=>coopStartConnection('client'));
  await expect.poll(()=>run(guest,()=>coop.myId)).toBe(1);await guest.locator('#coopReady').click();
  await expect(page.locator('#coopStart')).toBeEnabled();await page.locator('#coopStart').click();
  await expect.poll(()=>run(guest,()=>coop.running)).toBe(true);
  await run(page,()=>{
    arcadeEntranceStep(CONTESTANT_STAGE.duration);state.arcadeInputLock=0;state.phase='combat';state.encounter=null;
    enemies=[];pickups=[];boss=null;state.supplyT=99999;circuit.hazardT=99999;
    for(const q of coop.players){q.x=200;q.y=q.pid===0?180:380;q.invuln=999;}
  });
  await expect.poll(()=>run(guest,()=>state.mode==='play'&&!arcadeInputBlocked()&&Math.abs(p.x-200)<1)).toBe(true);
  for(const tab of [page,guest])await tab.evaluate(delay=>{window.__latency.delay=delay;},delay);
  // Observe the shipped RAF loop; do not advance its clocks or simulate input.
  // Actual elapsed dt matters when CI schedules the two browsers at different rates.
  await Promise.all([page,guest].map(tab=>run(tab,()=>{
    const log=window.__movement={frames:[],corrections:[],changes:[],snapshots:[],recording:false,started:performance.now(),elapsed:0,tick:0};
    cameraChoices.landscape='near';cameraMotion.ready=false;
    log.readiness=()=>{const motion=coop._remoteMotion,at=performance.now();return{at,cursor:motion?.time,latest:motion?.latest,lagMs:motion?motion.latest-motion.time:Infinity,
      ageMs:motion?at-motion.arrived:Infinity,players:coop.players.map(q=>({pid:q.pid,...coopRenderPosition(q)}))};};
    const advance=coopFrame,draw=render,receive=coopReceiveState;
    coopFrame=function(dt,elapsed=dt){log.dt=dt;log.presentationDt=elapsed;log.tick++;return advance(dt,elapsed);};
    render=function(){
      const value=draw();if(!log.recording||log.drawn===log.tick)return value;log.drawn=log.tick;
      const mx=(coop.role==='client'?coop.lastLocalInput:inputVector())?.mx||0,phase=mx>0?'forward':mx<0?'reverse':'stopped';
      if(phase!==log.phase){log.phase=phase;log.phaseTime=0;log.changes.push({phase,wall:Date.now(),at:performance.now()});}
      log.phaseTime+=log.dt;log.elapsed+=log.dt;
      const local=coopRenderPosition(coopLocal()),other=coop.players.find(q=>q.pid!==coop.myId),remote=coopRenderPosition(other);
      const camera=cameraTarget(),motion=coop._remoteMotion,samples=motion?.tracks.get('player:0')?.samples;
      log.frames.push({frame:log.frames.length,at:performance.now(),wall:Date.now(),lastFrame,accumulator,dt:log.dt,presentationDt:log.presentationDt,elapsed:log.elapsed,phase,phaseTime:log.phaseTime,mx,
        x:local.x,remote:remote.x,simulation:coopLocal().x,camera:view.cameraX,focus:camera.focus.x,
        motion:motion&&{time:motion.time,latest:motion.latest,oldest:samples?.[0]?.at,oldestX:samples?.[0]?.x,newestX:samples?.at(-1)?.x,count:samples?.length}});
      return value;
    };
    coopReceiveState=function(packet){
      const local=coopLocal(),other=coop.players.find(q=>q.pid!==coop.myId),before=coopRenderPosition(local),remoteBefore=coopRenderPosition(other),seq=coop.lastSnapshot;
      receive(packet);
      if(log.recording&&seq!==coop.lastSnapshot){const after=coopRenderPosition(coopLocal()),remoteAfter=coopRenderPosition(coop.players.find(q=>q.pid!==coop.myId));
        log.corrections.push({seq:packet.seq,sentAt:packet.sentAt,at:performance.now(),phase:log.phase,dx:after.x-before.x,remoteDx:remoteAfter.x-remoteBefore.x});}
    };
  })));
  await Promise.all([page,guest].map(tab=>run(tab,()=>{window.__movement.recording=true;})));
  // Let normal RAF drain stationary startup history before measuring movement.
  // Keep recording so warm-up cannot hide a received-packet position jump.
  const barrier=await run(page,()=>({sampleAt:coop._poseAt,wall:Date.now()}));
  const readinessBefore=await guest.evaluate(()=>window.__movement.readiness());
  let readinessAfter;
  try{
    const ready=await guest.waitForFunction(({sampleAt})=>{
      const value=window.__movement.readiness();
      return value.latest>=sampleAt&&value.lagMs<=150&&value.ageMs<=250&&value.players.length===2&&
        value.players.every(q=>Math.abs(q.x-200)<.05&&Math.abs(q.y-(q.pid===0?180:380))<.05)&&value;
    },barrier,{timeout:20_000});
    readinessAfter=await ready.jsonValue();await ready.dispose();
  }catch(error){
    const diagnostic=await guest.evaluate(()=>({after:window.__movement.readiness(),frames:window.__movement.frames,corrections:window.__movement.corrections}));
    const evidence=info.outputPath('latency-readiness.json');await writeFile(evidence,JSON.stringify({barrier,before:readinessBefore,...diagnostic},null,2));
    await info.attach('latency-readiness.json',{path:evidence,contentType:'application/json'});throw error;
  }
  const readiness={barrier,before:readinessBefore,after:readinessAfter,waitMs:readinessAfter.at-readinessBefore.at};
  await Promise.all([page,guest].map(tab=>tab.keyboard.down('KeyD')));
  const phaseFor=async(phase,duration)=>guest.waitForFunction(({phase,duration})=>window.__movement.phase===phase&&window.__movement.phaseTime>=duration,{phase,duration},{timeout:15_000});
  await phaseFor('forward',1.8);
  // The host cannot reverse during the guest's forward measurement window.
  await Promise.all([page,guest].map(async tab=>{await tab.keyboard.up('KeyD');await tab.keyboard.down('KeyA');}));
  await phaseFor('reverse',1);
  await Promise.all([page,guest].map(tab=>tab.keyboard.up('KeyA')));
  await phaseFor('stopped',2);
  await Promise.all([page,guest].map(tab=>run(tab,()=>{window.__movement.recording=false;})));
  const result=await run(guest,()=>({frames:window.__movement.frames,corrections:window.__movement.corrections,changes:window.__movement.changes,ping:coop.ping,transport:{...window.__latency},connection:coop.hostLink.pc.connectionState}));
  const host=await run(page,()=>({position:coop.players[1].x,rightLimit:BOUNDS.r-coop.players[0].r,frames:window.__movement.frames,changes:window.__movement.changes,snapshots:window.__movement.snapshots}));
  // Leave room for an 85 ms production frame at either edge of the measured span.
  const active=result.frames.filter(frame=>frame.phase==='forward'&&frame.phaseTime>=.7&&frame.phaseTime<1.55);
  // Prediction follows capped simulation dt; remote presentation follows real time.
  // Compare the same 60 Hz travel bound using each subsystem's actual clock.
  const steps=active.slice(1).map((frame,i)=>({local:(frame.x-active[i].x)/(frame.dt*60),remote:(frame.remote-active[i].remote)/(Math.min(frame.presentationDt,.25)*60),camera:(frame.camera-active[i].camera)/(frame.dt*60)}));
  const corrections=result.corrections.filter(frame=>frame.at>active[0].at&&frame.at<active.at(-1).at);
  const reverseStarted=result.changes.find(change=>change.phase==='reverse').at;
  const forwardEnd=result.frames.findLast(frame=>frame.phase==='forward'),reversing=result.frames.filter(frame=>frame.phase==='reverse'&&frame.phaseTime<.15),settled=result.frames.filter(frame=>frame.phase==='stopped'&&frame.phaseTime>=1.6&&frame.at>reverseStarted);
  const metrics={frames:active.length,ping:result.ping,transport:result.transport,connection:result.connection,
    maxFrameMs:Math.max(...result.frames.map(frame=>frame.dt*1000)),maxPresentationFrameMs:Math.max(...result.frames.map(frame=>frame.presentationDt*1000)),maxWallFrameMs:Math.max(...result.frames.slice(1).map((frame,i)=>frame.at-result.frames[i].at)),
    backwards:steps.filter(step=>step.local<-.5).length,worstCorrection:Math.min(...corrections.map(frame=>frame.dx)),
    maxReceiptCorrection:Math.max(...result.corrections.map(frame=>Math.abs(frame.dx))),maxRemoteReceiptCorrection:Math.max(...result.corrections.map(frame=>Math.abs(frame.remoteDx))),
    maxLocalStep:Math.max(...steps.map(step=>step.local)),maxRemoteStep:Math.max(...steps.map(step=>step.remote)),
    minRemoteStep:Math.min(...steps.map(step=>step.remote)),distance:active.at(-1).x-active[0].x,remoteDistance:active.at(-1).remote-active[0].remote,
    cameraBackwards:steps.filter(step=>step.camera<-.5).length,maxCameraStep:Math.max(...steps.map(step=>step.camera)),
    reversedDistance:reversing.at(-1).x-forwardEnd.x,settledDrift:Math.max(...settled.map(frame=>frame.x))-Math.min(...settled.map(frame=>frame.x)),
    finalError:Math.abs(settled.at(-1).x-host.position),cameraError:Math.max(...result.frames.map(frame=>Math.abs(frame.focus-frame.x)))};
  const evidence=info.outputPath('latency-motion.json');await writeFile(evidence,JSON.stringify({metrics,readiness,...result,host},null,2));
  await info.attach('latency-motion.json',{path:evidence,contentType:'application/json'});
  console.log('LATENCY MOTION',JSON.stringify(metrics));
  expect(result.connection).toBe('connected');expect(active.length).toBeGreaterThanOrEqual(9);expect(corrections.length).toBeGreaterThan(3);
  expect(active.at(-1).phaseTime-active[0].phaseTime).toBeGreaterThan(.65);
  expect(host.changes.find(change=>change.phase==='reverse').wall).toBeGreaterThan(active.at(-1).wall);
  const hostDuringMeasurement=host.frames.filter(frame=>frame.wall>=active[0].wall&&frame.wall<=active.at(-1).wall);
  expect(hostDuringMeasurement.every(frame=>frame.phase==='forward')).toBe(true);
  expect(hostDuringMeasurement.at(-1).x).toBeLessThan(host.rightLimit);
  if(delay){expect(result.transport.delayed).toBeGreaterThan(30);expect(result.transport.dropped).toBeGreaterThan(3);expect(result.transport.reordered).toBeGreaterThan(3);expect(result.ping).toBeGreaterThan(delay*1.8);}
  expect(metrics.backwards).toBe(0);expect(metrics.worstCorrection).toBeGreaterThan(-1);expect(metrics.distance).toBeGreaterThan(100);
  expect(metrics.maxReceiptCorrection).toBeLessThan(.01);expect(metrics.maxRemoteReceiptCorrection).toBeLessThan(.01);
  expect(metrics.maxLocalStep).toBeLessThan(7);expect(metrics.maxRemoteStep).toBeLessThan(7);
  expect(metrics.minRemoteStep).toBeGreaterThan(-.5);expect(metrics.remoteDistance).toBeGreaterThan(100);
  expect(metrics.cameraBackwards).toBe(0);expect(metrics.maxCameraStep).toBeLessThan(7);
  expect(metrics.reversedDistance).toBeLessThan(-5);expect(metrics.settledDrift).toBeLessThan(2);expect(metrics.finalError).toBeLessThan(3);expect(metrics.cameraError).toBeLessThan(.01);
  expect(errors).toEqual([]);
});

test('remote interpolation preserves authoritative poses, freezes through gaps and resets reused entities',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    coop.role='client';coop.myId=1;p=coop.players[1];p.x=777;p.y=300;
    const local={...p},remote={...coop.players[0]},packet=(at,x)=>({sentAt:at,players:[{...remote,x,y:200},{...local}],
      enemies:[{id:901,type:'grunt',x:x+10,y:200}],pickups:[{id:902,type:'cash',x:x+20,y:200}],boss:{id:903,type:'house',phase:1,x:x+30,y:200}});
    const accept=(msg,reset=false)=>{
      coopRememberMotion(msg,reset);coop.players=msg.players;enemies=msg.enemies;pickups=msg.pickups;boss=msg.boss;p=coop.players[1];coopInterpolateMotion(.05);
    };
    for(let n=0;n<6;n++)accept(packet(1000+n*50,200+n*10),n===0);
    const objects=()=>[coop.players[0],enemies[0],pickups[0],boss];
    const interpolated=objects().map(q=>({shown:q.x,raw:coopAuthoritativePosition(q).x})),localPosition=p.x;
    const stale=coopRememberMotion(packet(1100,900)),latest=coop._remoteMotion.latest;
    for(let n=0;n<20;n++)coopInterpolateMotion(.1);
    const frozen=objects().map(q=>q.x),cursor=coop._remoteMotion.time;
    accept(packet(10,800),true);const reset=objects().map(q=>q.x);
    coopResetRemoteMotion();return{interpolated,localPosition,stale,latest,frozen,cursor,reset,cleared:coop._remoteMotion===null,rawRemoved:objects().every(q=>!q._coopMotionPose)};
  });
  expect(result.interpolated).toEqual([0,10,20,30].map(offset=>({shown:240+offset,raw:250+offset})));
  expect(result).toMatchObject({localPosition:777,stale:false,latest:1250,frozen:[250,260,270,280],cursor:1250,reset:[800,810,820,830],cleared:true,rawRemoved:true});
});

test('remote respawns, vehicle changes and teleports never interpolate from an incompatible pose',async({game})=>{
  await combat(game,2);
  const rows=await run(game,()=>{
    coop.role='client';coop.myId=1;p=coop.players[1];const remote={...coop.players[0]},local={...p},rows=[];
    for(const change of [{lives:0,deadT:.85},{vehicle:{type:'jeep'}},{x:800}]){
      coopResetRemoteMotion();
      for(const [at,x,fields]of [[1000,200,{}],[1050,220,{}],[1100,240,change]]){
        const msg={sentAt:at,players:[{...remote,x,y:200,...fields},{...local}],enemies:[],pickups:[],boss:null};
        coopRememberMotion(msg);coop.players=msg.players;enemies=[];pickups=[];boss=null;p=coop.players[1];coopInterpolateMotion(.01);
      }
      rows.push({shown:coop.players[0].x,raw:coopAuthoritativePosition(coop.players[0]).x});
    }
    return rows;
  });
  expect(rows).toEqual([{shown:240,raw:240},{shown:240,raw:240},{shown:800,raw:800}]);
});

test('a stalled display keeps its interpolation anchor and local menus continue the remote clock',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    coop.role='client';coop.myId=1;p=coop.players[1];coop.testInput=coopBlankInput();
    const local={...p},remote={...coop.players[0]},received=[];
    coopResetRemoteMotion();
    // Continuous arrivals while rendering is stalled exceed the eight-sample cap.
    for(let n=0;n<12;n++){
      const packet={sentAt:1000+n*40,players:[{...remote,x:200+n*8,y:200},{...local}],enemies:[],pickups:[],boss:null};
      coopRememberMotion(packet);coop.players=packet.players;p=coop.players[1];enemies=[];pickups=[];boss=null;coopInterpolateMotion(0);
      received.push(coop.players[0].x);
    }
    const bounded=coop._remoteMotion.tracks.get('player:0').samples.length,cursor=coop._remoteMotion.time,shown=[];
    state.mode='pause';for(let frame=0;frame<20;frame++){coopFrame(STEP);shown.push(coop.players[0].x);}
    const menu={before:cursor,after:coop._remoteMotion.time,local:p.x,pending:coop.prediction?.pending.length||0};
    state.mode='play';for(let frame=0;frame<40;frame++){coopFrame(STEP);shown.push(coop.players[0].x);}
    return{received,bounded,menu,local:local.x,shown};
  });
  expect(result.received).toEqual(Array(12).fill(200));expect(result.bounded).toBeLessThanOrEqual(8);
  expect(result.menu.after).toBeGreaterThan(result.menu.before+200);expect(result.menu.local).toBe(result.local);expect(result.menu.pending).toBe(0);
  const steps=result.shown.slice(1).map((x,i)=>x-result.shown[i]);
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);expect(Math.max(...steps)).toBeLessThan(4);
  expect(result.shown.at(-1)).toBe(288);
});

test('host movement commands validate atomically, acknowledge once and cannot invent simulation time',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const q=coop.players[1];q.x=300;q.y=350;coopPrepareMotion(q);const epoch=q.motionEpoch,command=seq=>[seq,1,0,0,false];
    const invalid=[{motionEpoch:epoch-1,commands:[command(1)]},{commands:Array(121).fill(command(1))},
      {commands:[[1,Infinity,0,0,false]]},{commands:[[1,1,0,0,'false']]},{commands:[command(1),command(1)]},
      {commands:[command(1.5)]},{commands:[command(121)]},{commands:[command(0)]}];
    const rejected=invalid.map(fields=>!coopAcceptMotion(q,{motionEpoch:epoch,...fields})),before=q._motionQueue.size;
    const message={motionEpoch:epoch,commands:[command(1),command(2)]};
    const accepted=coopAcceptMotion(q,message),duplicate=coopAcceptMotion(q,message),queued=q._motionQueue.size;
    const start=q.x;updatePlayer(STEP);const first={distance:q.x-start,ack:q.motionAck};updatePlayer(STEP);const second={distance:q.x-start,ack:q.motionAck};
    coopAcceptMotion(q,message);for(let n=0;n<10;n++)updatePlayer(STEP);
    const final={distance:q.x-start,ack:q.motionAck,queued:q._motionQueue.size};
    const catchup=[];for(const idle of [0,30]){
      coopPrepareMotion(q,true);q.x=300;for(let n=0;n<idle;n++)updatePlayer(STEP);
      coopAcceptMotion(q,{motionEpoch:q.motionEpoch,commands:Array.from({length:30},(_,i)=>command(i+1))});
      const origin=q.x;let previous=q.x;for(let frame=1;frame<=20;frame++){
        updatePlayer(STEP);catchup.push({idle,frame,distance:q.x-origin,step:q.x-previous});previous=q.x;
      }
    }
    return{rejected,before,accepted,duplicate,queued,first,second,final,speed:q.speed,catchup};
  });
  expect(result.rejected).toEqual(Array(8).fill(true));expect(result).toMatchObject({before:0,accepted:true,duplicate:true,queued:2,first:{ack:1},second:{ack:2},final:{ack:2,queued:0}});
  expect(result.first.distance).toBeCloseTo(result.speed/60);expect(result.second.distance).toBeCloseTo(result.speed/30);expect(result.final.distance).toBeCloseTo(result.second.distance);
  for(const sample of result.catchup){
    expect(sample.distance).toBeLessThanOrEqual(result.speed*(sample.frame/60+Math.min(.1,sample.idle/60))+1e-8);
    expect(sample.step).toBeLessThanOrEqual(result.speed*3/60+1e-8);
  }
});

test('motion epochs discard queued inputs across pauses, deaths, vehicles and room changes',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const q=coop.players[1],rows=[];
    for(const change of [()=>{state.mode='pause';},()=>{state.mode='play';},()=>{q.lives--;q.deadT=.85;},()=>{q.deadT=0;},()=>{q.vehicle={type:'jeep'};},()=>{q.vehicle=null;},()=>enterCircuitRoom('motor')]){
      coopPrepareMotion(q);const epoch=q.motionEpoch,message={motionEpoch:epoch,commands:[[1,1,0,0,false]]};coopAcceptMotion(q,message);
      change();coopPrepareMotion(q);rows.push({changed:q.motionEpoch>epoch,queued:q._motionQueue.size,ack:q.motionAck,stale:coopAcceptMotion(q,message)});
    }
    coop.role='client';coop.myId=1;p=q;state.mode='play';state.phase='combat';q.lives=3;q.deadT=0;
    coopResetPrediction(q.motionEpoch);for(let n=0;n<180;n++)coopCaptureMotion(STEP,{mx:1,my:0,angle:0,firing:false});
    const bounded={pending:coop.prediction.pending.length,seq:coop.prediction.seq};
    const old={...q};q.motionEpoch++;coopReconcileMotion(q,old,true);
    return{rows,bounded,reset:{pending:coop.prediction.pending.length,epoch:coop.prediction.epoch,current:q.motionEpoch,error:coop.visualError}};
  });
  expect(result.rows).toEqual(Array.from({length:7},()=>({changed:true,queued:0,ack:0,stale:false})));
  expect(result.bounded).toEqual({pending:120,seq:120});expect(result.reset).toEqual({pending:0,epoch:result.reset.current,current:result.reset.current,error:{x:0,y:0}});
});

test('local presentation moves evenly at 30, 60, 120 and 144 Hz without changing simulation during render',async({game})=>{
  await combat(game,2);
  const rows=await run(game,()=>{
    const q=coop.players[1];coopPrepareMotion(q,true);coop.role='client';coop.myId=1;coopSwitch(q);
    cameraChoices.landscape='near';cameraChoices.portrait='near';const rows=[];
    for(const fps of [30,60,120,144]){
      p.x=200;p.y=300;p.rollT=0;p.vehicle=null;coopResetPrediction(p.motionEpoch);const positions=[];
      for(let frame=0;frame<fps;frame++){coopCaptureMotion(1/fps,{mx:1,my:0,angle:0,firing:false});positions.push(coopRenderPosition(p).x);}
      const steps=positions.slice(5).map((x,i)=>x-positions[i+4]),shown=coopRenderPosition(p),snapshot=()=>JSON.stringify({x:p.x,y:p.y,walk:p.walk,weaponT:p.weaponT,fireT:p.fireT,record:p.record,bonuses:p.bonuses,vehicle:p.vehicle});
      const before=snapshot(),draw=drawUnit;let drawn;
      drawUnit=function(unit,kind){if(kind==='player'&&unit.pid===1)drawn={x:unit.x,y:unit.y};return draw(unit,kind);};
      try{render();}finally{drawUnit=draw;}
      rows.push({fps,speed:p.speed,minimum:Math.min(...steps),maximum:Math.max(...steps),simulation:p.x-200,display:shown.x-200,drawn,shown,focus:cameraTarget().focus,restored:snapshot()===before});
    }
    return rows;
  });
  for(const row of rows){
    expect(row.minimum,`${row.fps} Hz minimum frame travel`).toBeCloseTo(row.speed/row.fps,8);
    expect(row.maximum,`${row.fps} Hz maximum frame travel`).toBeCloseTo(row.speed/row.fps,8);
    expect(row.simulation,`${row.fps} Hz simulation distance`).toBeCloseTo(row.speed,8);
    expect(row.display,`${row.fps} Hz presentation distance`).toBeCloseTo(row.speed*(1-1/60),8);
    expect(row.drawn).toEqual(row.shown);expect(row.focus).toEqual(row.shown);expect(row.restored).toBe(true);
  }
});
