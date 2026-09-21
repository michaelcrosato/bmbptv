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
