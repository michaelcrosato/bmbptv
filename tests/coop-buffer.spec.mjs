import { test, expect, run, combat } from './helpers/game.mjs';

test('a capped remote buffer preserves the active segment when future movement reverses',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    coop.role='client';coop.myId=1;p=coop.players[1];coopResetRemoteMotion();
    const local={...p},remote={...coop.players[0]},arrivals=[];
    const position=at=>at<=1200?200+(at-1000)*.2:240-(at-1200)*.2;
    const accept=at=>{
      const packet={sentAt:at,players:[{...remote,x:position(at),y:200},{...local}],enemies:[],pickups:[],boss:null};
      coopRememberMotion(packet);coop.players=packet.players;p=coop.players[1];enemies=[];pickups=[];boss=null;
      coopInterpolateMotion(0);
    };
    accept(1000);accept(1050);
    // Hold rendering halfway through the first segment while future samples arrive.
    // Future arrivals must preserve that segment while rendering is behind.
    coop._remoteMotion.time=1025;coopInterpolateMotion(0);
    const start=coop.players[0].x;
    for(let at=1100;at<=1550;at+=50){
      accept(at);const motion=coop._remoteMotion,track=motion.tracks.get('player:0');
      arrivals.push({x:coop.players[0].x,time:motion.time,count:track.samples.length,latest:motion.latest});
    }
    const bracket=coop._remoteMotion.tracks.get('player:0').samples.slice(0,2).map(sample=>sample.at);
    const frames=[{x:coop.players[0].x,time:coop._remoteMotion.time}];
    for(let frame=0;frame<60;frame++){
      coopInterpolateMotion(STEP);frames.push({x:coop.players[0].x,time:coop._remoteMotion.time});
    }
    return{start,arrivals,bracket,frames,raw:coopAuthoritativePosition(coop.players[0]).x};
  });
  expect(result.start).toBe(205);expect(result.bracket).toEqual([1000,1050]);
  for(const [i,sample]of result.arrivals.entries()){
    expect(sample.x,`arrival ${i} must not change the active segment`).toBe(result.start);
    expect(sample.time).toBe(1025);expect(sample.count).toBeLessThanOrEqual(8);
    expect(sample.latest).toBe(1100+i*50);
  }
  for(let i=1;i<result.frames.length;i++){
    const before=result.frames[i-1],after=result.frames[i],elapsed=after.time-before.time;
    expect(elapsed).toBeGreaterThanOrEqual(0);
    // Every retained segment has speed <=200 units/s, including the reversal.
    expect(Math.abs(after.x-before.x)).toBeLessThanOrEqual(elapsed*.2+1e-8);
    expect(Math.abs(after.x-before.x)).toBeLessThanOrEqual(200/60*1.15+1e-8);
  }
  expect(result.frames.some(frame=>frame.x>result.start)).toBe(true);
  expect(result.frames.at(-1)).toEqual({x:170,time:1550});expect(result.raw).toBe(170);
});

test('continuous arrivals preserve remote movement across render backlog and long host pose intervals',async({game})=>{
  await combat(game,2);
  const results=await run(game,()=>{
    coop.role='client';coop.myId=1;coopSwitch(coop.players[1]);enemies=[];pickups=[];boss=null;
    const local={...p},remote={...coop.players[0]},now=performance.now,results=[];let arrived=10000;
    performance.now=()=>arrived;
    try{
      for(const kind of ['render backlog','host pose interval']){
        coopResetRemoteMotion();
        const position=at=>kind==='render backlog'&&at>1400?280-(at-1400)*.2:200+(at-1000)*.2;
        const accept=at=>{
          arrived+=50;
          const packet={sentAt:at,players:[{...remote,x:position(at),y:200},{...local}],enemies:[],pickups:[],boss:null};
          coopRememberMotion(packet);coop.players=packet.players;p=coop.players[1];coopInterpolateMotion(0);
        };
        accept(1000);accept(1050);
        const cursor=kind==='render backlog'?1025:1050;
        coop._remoteMotion.time=cursor;coopInterpolateMotion(0);
        const history=coop._remoteMotion,start=coop.players[0].x,receipts=[];
        // Isolate the two former reset proxies: small pose gaps build a >600ms
        // backlog, or one 600ms pose gap arrives with exactly 600ms cursor lag.
        const arrivals=kind==='render backlog'?Array.from({length:15},(_,i)=>1100+i*50):[1650];
        for(const at of arrivals){
          accept(at);const motion=coop._remoteMotion,track=motion.tracks.get('player:0');
          receipts.push({shown:coop.players[0].x,time:motion.time,latest:motion.latest,
            preserved:motion===history,count:track.samples.length});
        }
        const bracket=coop._remoteMotion.tracks.get('player:0').samples.slice(0,2).map(sample=>sample.at);
        const frames=[{x:coop.players[0].x,time:coop._remoteMotion.time}];
        for(let i=0;i<100;i++){
          coopInterpolateMotion(STEP);frames.push({x:coop.players[0].x,time:coop._remoteMotion.time});
        }
        results.push({kind,cursor,start,receipts,bracket,frames,last:arrivals.at(-1),
          final:position(arrivals.at(-1)),raw:coopAuthoritativePosition(coop.players[0]).x});
      }
      return results;
    }finally{performance.now=now;}
  });
  for(const result of results){
    for(const sample of result.receipts){
      expect(sample.preserved,result.kind).toBe(true);
      expect(sample.shown,result.kind).toBe(result.start);expect(sample.time).toBe(result.cursor);
      expect(sample.count).toBeLessThanOrEqual(8);
    }
    expect(result.bracket).toEqual(result.kind==='render backlog'?[1000,1050]:[1050,1650]);
    for(let i=1;i<result.frames.length;i++){
      const before=result.frames[i-1],after=result.frames[i],elapsed=after.time-before.time;
      expect(elapsed).toBeGreaterThanOrEqual(0);expect(after.time).toBeLessThanOrEqual(result.last);
      expect(Math.abs(after.x-before.x)).toBeLessThanOrEqual(elapsed*.2+1e-8);
      expect(Math.abs(after.x-before.x)).toBeLessThanOrEqual(200/60*1.15+1e-8);
    }
    expect(result.frames.at(-1)).toEqual({x:result.final,time:result.last});expect(result.raw).toBe(result.final);
  }
});

test('remote movement freezes at known data and resets after actual arrival silence',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    coop.role='client';coop.myId=1;coopSwitch(coop.players[1]);coopResetRemoteMotion();
    enemies=[];pickups=[];boss=null;
    const local={...p},remote={...coop.players[0]},now=performance.now;let arrived=10000;
    performance.now=()=>arrived;
    const accept=at=>{
      const packet={sentAt:at,players:[{...remote,x:200+(at-1000)*.2,y:200},{...local}],enemies:[],pickups:[],boss:null};
      coopRememberMotion(packet);coop.players=packet.players;p=coop.players[1];coopInterpolateMotion(0);
    };
    try{
      accept(1000);arrived+=50;accept(1050);
      const history=coop._remoteMotion;
      for(let i=0;i<20;i++)coopInterpolateMotion(.25);
      const frozen={x:coop.players[0].x,time:coop._remoteMotion.time,latest:coop._remoteMotion.latest};
      arrived+=750;accept(1100);
      const boundary={preserved:coop._remoteMotion===history,x:coop.players[0].x,time:coop._remoteMotion.time};
      arrived+=751;accept(1150);
      const resumed={reset:coop._remoteMotion!==history,x:coop.players[0].x,time:coop._remoteMotion.time,
        count:coop._remoteMotion.tracks.get('player:0').samples.length};
      for(let i=0;i<20;i++)coopInterpolateMotion(.25);
      return{frozen,boundary,resumed,final:{x:coop.players[0].x,time:coop._remoteMotion.time}};
    }finally{performance.now=now;}
  });
  expect(result.frozen).toEqual({x:210,time:1050,latest:1050});
  expect(result.boundary).toEqual({preserved:true,x:210,time:1050});
  expect(result.resumed).toEqual({reset:true,x:230,time:1050,count:1});
  expect(result.final).toEqual({x:230,time:1150});
});

test('slow real frames advance remote presentation time while prediction keeps its simulation cap',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    coop.role='client';coop.myId=1;coopSwitch(coop.players[1]);coopResetRemoteMotion();
    p.motionEpoch=1;coopResetPrediction(1);coop.testInput={mx:0,my:0,angle:0,firing:false};
    enemies=[];pickups=[];boss=null;const remote={...coop.players[0]},receipts=[],frames=[];
    const accept=(at,x)=>{
      const before=coop.players[0].x,motion=coop._remoteMotion;
      const packet={sentAt:at,players:[{...remote,x,y:200},p],enemies:[],pickups:[],boss:null};
      coopRememberMotion(packet);coop.players=packet.players;coopInterpolateMotion(0);
      return{dx:coop.players[0].x-before,reset:motion!==coop._remoteMotion};
    };
    accept(1000,200);lastFrame=1000;
    const startClock=clock;
    for(let n=1;n<=20;n++){
      // Host timestamps advance by150ms; capped host physics travels for85ms.
      receipts.push(accept(1000+n*150,200+n*.085*205));
      frame(1000+n*150);
      frames.push({shown:coop.players[0].x,time:coop._remoteMotion.time,latest:coop._remoteMotion.latest});
    }
    return{receipts,frames,simulationElapsed:clock-startClock,predictedSteps:coop.prediction.seq,mode:state.mode};
  });
  expect(result.mode).toBe('play');expect(result.simulationElapsed).toBeCloseTo(20*.085,9);
  expect(result.predictedSteps).toBe(102);
  expect(result.receipts.every(receipt=>!receipt.reset)).toBe(true);
  expect(Math.max(...result.receipts.map(receipt=>Math.abs(receipt.dx)))).toBeLessThan(.01);
  for(const sample of result.frames)expect(sample.latest-sample.time).toBeLessThanOrEqual(100);
  for(let i=1;i<result.frames.length;i++){
    expect(result.frames[i].time).toBeGreaterThan(result.frames[i-1].time);
    expect(result.frames[i].shown).toBeGreaterThanOrEqual(result.frames[i-1].shown);
  }
});

test('snapshots timestamp completed movement despite compressed sends and no-step frames',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    enemies=[];pickups=[];boss=null;state.encounter=null;
    const host=coop.players[0];host.x=200;host.y=200;keys.clear();
    lastFrame=1000;accumulator=0;delete coop._poseAt;
    const now=performance.now,advance=update,inside=[];let wireTime=6000;
    performance.now=()=>wireTime;
    try{
      const fallback=JSON.parse(coopSnapshot(true)).sentAt;
      frame(1020);const first=JSON.parse(coopSnapshot(true));keys.add('KeyD');
      update=function(dt){const value=advance(dt);const packet=JSON.parse(coopSnapshot(true));inside.push({at:packet.sentAt,x:packet.players[0].x});return value;};
      for(const at of [1103.3333333333333,1153.3333333333333,1170,1203.3333333333333])frame(at);
      wireTime+=102.7;const last=JSON.parse(coopSnapshot(true));
      wireTime+=20;const duplicate=JSON.parse(coopSnapshot(true));
      const pose=host.x;frame(lastFrame+1);wireTime+=20;const noStep=JSON.parse(coopSnapshot(true));
      const source={fallback,first:{at:first.sentAt,x:first.players[0].x},last:{at:last.sentAt,x:last.players[0].x},
        duplicateAt:duplicate.sentAt,noStepAt:noStep.sentAt,noStepMovement:host.x-pose,inside};
      update=advance;keys.clear();coop.role='client';coop.myId=1;coopResetRemoteMotion();
      const receipts=[];
      for(const packet of [first,last,duplicate,noStep]){
        const before=coop.players[0].x;coopRememberMotion(packet);coop.players=packet.players;p=coop.players[1];coopInterpolateMotion(0);
        receipts.push(coop.players[0].x-before);
      }
      const samples=coop._remoteMotion.tracks.get('player:0').samples.length,positions=[coop.players[0].x];
      for(let i=0;i<30;i++){coopInterpolateMotion(STEP);positions.push(coop.players[0].x);}
      return{source,samples,receipts:receipts.slice(1),positions};
    }finally{performance.now=now;update=advance;keys.clear();}
  });
  const {source}=result;
  expect(source.fallback).toBe(6000);expect(source.last.at-source.first.at).toBeCloseTo(1000*11/60,7);
  expect(source.last.x-source.first.x).toBeCloseTo(205*11/60,3);
  expect(source.duplicateAt).toBe(source.last.at);expect(source.noStepAt).toBe(source.last.at);expect(source.noStepMovement).toBe(0);
  expect(source.inside).toHaveLength(11);
  for(const [i,sample]of source.inside.entries())expect(sample.at).toBeCloseTo(source.first.at+(i+1)*1000/60,7);
  expect(result.samples).toBe(2);expect(result.receipts).toEqual([0,0,0]);
  for(let i=1;i<result.positions.length;i++){
    const distance=result.positions[i]-result.positions[i-1];
    expect(distance).toBeGreaterThanOrEqual(0);expect(distance).toBeLessThanOrEqual(205/60*1.15+.001);
  }
  expect(result.positions.at(-1)).toBe(source.last.x);
});

test('completed-step pose timestamps stay monotonic when simulation speed changes',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    enemies=[];pickups=[];boss=null;state.encounter=null;lastFrame=1000;accumulator=0;delete coop._poseAt;
    const value=dv,advance=update,steps=[],frames=[];let speed=1;
    dv=(key,fallback)=>key==='sim.speed'?speed:value(key,fallback);
    update=function(dt){steps.push({at:coop._poseAt,raf:lastFrame});return advance(dt);};
    try{
      for(const [at,rate]of [[1020,1],[1021,.1],[1022,3],[1100,3],[1150,.1],[1200,1]]){
        speed=rate;frame(at);frames.push({at,pose:coop._poseAt,count:steps.length});
      }
      return{steps,frames};
    }finally{dv=value;update=advance;}
  });
  expect(result.steps.length).toBeGreaterThan(10);
  expect(result.frames[1].pose).toBe(result.frames[0].pose);expect(result.frames[2].pose).toBe(result.frames[0].pose);
  for(const [i,step]of result.steps.entries()){
    expect(step.at).toBeLessThanOrEqual(step.raf);
    if(i)expect(step.at).toBeGreaterThan(result.steps[i-1].at);
  }
});
