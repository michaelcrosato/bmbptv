import { test, expect, run, combat } from './helpers/game.mjs';

test('host catch-up and guest replay expire a roll on the same consumed step',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    enemies=[];pickups=[];state.encounter.remaining=999;
    const q=coop.players[1];Object.assign(q,{perk:'H',x:300,y:300,rollT:.03,rollAim:0});
    coopPrepareMotion(q,true);
    const initial=structuredClone(coopPackObject(q));
    coopAcceptMotion(q,{motionEpoch:q.motionEpoch,commands:Array.from({length:9},(_,i)=>[i+1,0,0,0,false])});
    q._motionCredit=.1;update(STEP);
    const host={x:q.x,y:q.y,rollT:q.rollT,ack:q.motionAck,steps:q._motionSteps.length};
    coop.role='client';coop.myId=1;coop.players[1]=initial;coopSwitch(initial);
    for(let i=0;i<3;i++)coopPredict(STEP,{mx:0,my:0,angle:0,firing:false},true);
    return{host,replay:{x:p.x,y:p.y,rollT:p.rollT}};
  });
  expect(result.host.ack).toBe(3);expect(result.host.steps).toBe(3);
  expect(result.host.x).toBeCloseTo(300+560/60,9);
  expect(result.replay).toEqual({x:result.host.x,y:result.host.y,rollT:result.host.rollT});
  expect(result.host.rollT).toBe(0);
});

test('an active roll continues through missing input without banking catch-up credit',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    enemies=[];pickups=[];state.encounter.remaining=999;
    const q=coop.players[1];Object.assign(q,{perk:'H',x:300,y:300,rollT:.1,rollAim:0});
    coopPrepareMotion(q,true);
    for(let i=0;i<3;i++)update(STEP);
    return{x:q.x,y:q.y,rollT:q.rollT,credit:q._motionCredit,ack:q.motionAck,queued:q._motionQueue.size};
  });
  expect(result.x).toBeCloseTo(328,9);expect(result.y).toBe(300);
  expect(result.rollT).toBeCloseTo(.05,9);expect(result.credit).toBeCloseTo(0,9);
  expect(result.ack).toBe(0);expect(result.queued).toBe(0);
});

test('repeated teammate hit-stop resets stale movement and resumes without accumulated backlog',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    enemies=[];pickups=[];state.encounter.remaining=999;
    const host=coop.players[0],q=coop.players[1],cycles=[];
    Object.assign(q,{x:650,y:350,invuln:999});coopPrepareMotion(q,true);
    let frozenCapture;
    for(let cycle=0;cycle<3;cycle++){
      coopWith(host,()=>{Object.assign(p,{x:200,y:200,deadT:0,invuln:0,shield:0,invulnerabilityT:0,rollT:0});state.lives=3;});
      const oldEpoch=q.motionEpoch,oldAck=q.motionAck;
      const stale={motionEpoch:oldEpoch,commands:Array.from({length:9},(_,i)=>[oldAck+i+1,1,0,0,false])};
      coopAcceptMotion(q,stale);
      // A real hazard kills the host late in this update, after guest movement.
      hazards.push({x:200,y:200,r:30,t:0,max:.01,dead:false});update(STEP);
      const entered={epoch:q.motionEpoch,ack:q.motionAck,queued:q._motionQueue.size,freeze:state.freeze};
      const staleRejected=!coopAcceptMotion(q,stale);
      if(cycle===0){
        coop.role='client';coop.myId=1;coopSwitch(q);coopResetPrediction(q.motionEpoch);
        coop.testInput={mx:1,my:0,angle:0,firing:false};const x=q.x;coopFrame(STEP*3);
        frozenCapture={pending:coop.prediction.pending.length,moved:q.x-x};
        coop.testInput=null;coop.role='host';coop.myId=0;coopSwitch(host);
      }
      // Even commands sent with the frozen generation must not leak past it.
      coopAcceptMotion(q,{motionEpoch:q.motionEpoch,commands:[[1,1,0,0,false]]});
      for(let i=0;i<20&&state.freeze>0;i++)update(STEP);
      const resumed={epoch:q.motionEpoch,ack:q.motionAck,queued:q._motionQueue.size,freeze:state.freeze};
      const x=q.x;
      for(let i=1;i<=20;i++){
        coopAcceptMotion(q,{motionEpoch:q.motionEpoch,commands:[[i,0,0,0,false]]});update(STEP);
      }
      cycles.push({oldEpoch,entered,staleRejected,resumed,settled:{ack:q.motionAck,queued:q._motionQueue.size,moved:q.x-x}});
    }
    return{cycles,frozenCapture};
  });
  expect(result.frozenCapture).toEqual({pending:0,moved:0});
  for(const row of result.cycles){
    expect(row.entered.freeze).toBeGreaterThan(0);expect(row.entered.epoch).toBeGreaterThan(row.oldEpoch);
    expect(row.entered.ack).toBe(0);expect(row.entered.queued).toBe(0);expect(row.staleRejected).toBe(true);
    expect(row.resumed.epoch).toBeGreaterThan(row.entered.epoch);
    expect(row.resumed.ack).toBe(0);expect(row.resumed.queued).toBe(0);expect(row.resumed.freeze).toBe(0);
    expect(row.settled).toEqual({ack:20,queued:0,moved:0});
  }
});

test('resuming an accepted relay session replaces its old motion generation',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const q=coop.players[1],sent=[];q.peer='relay-guest';coop.options={relay:true};
    coopPrepareMotion(q,true);
    const oldEpoch=q.motionEpoch,stale={motionEpoch:oldEpoch,commands:[[1,1,0,0,false],[2,1,0,0,false]]};
    coopAcceptMotion(q,stale);
    const link={accepted:true,pid:q.pid,remote:q.peer,control:{readyState:'open',bufferedAmount:0,send(raw){sent.push(JSON.parse(raw));}}};
    coopHello(link,{build:COOP_BUILD,token:q.token});
    const reset={epoch:q.motionEpoch,ack:q.motionAck,queued:q._motionQueue.size};
    const staleRejected=!coopAcceptMotion(q,stale);
    const freshAccepted=coopAcceptMotion(q,{motionEpoch:q.motionEpoch,commands:[[1,-1,0,0,false]]});
    return{oldEpoch,reset,staleRejected,freshAccepted,queued:[...q._motionQueue.values()].map(c=>({seq:c.seq,mx:c.mx})),
      sent:sent.map(msg=>msg.t),snapshotEpoch:sent.find(msg=>msg.t==='state')?.players.find(player=>player.pid===q.pid)?.motionEpoch};
  });
  expect(result.reset.epoch).toBeGreaterThan(result.oldEpoch);
  expect(result.reset.ack).toBe(0);expect(result.reset.queued).toBe(0);
  expect(result.staleRejected).toBe(true);expect(result.freshAccepted).toBe(true);
  expect(result.queued).toEqual([{seq:1,mx:-1}]);
  expect(result.sent).toEqual(['welcome','start','state']);expect(result.snapshotEpoch).toBe(result.reset.epoch);
});
