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
    // Their 550 ms span stays below the long-gap reset threshold.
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
