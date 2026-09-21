import { test, expect, run, combat } from './helpers/game.mjs';

test('unacknowledged commands replay through ordinary, dungeon and Ringfall walls exactly once',async({game})=>{
  await combat(game,2);
  const rows=await run(game,()=>{
    const rows=[],input={mx:1,my:0,angle:0,firing:false};
    for(const id of ['money','gauntlet','halo']){
      coop.role='host';coop.myId=0;coopSwitch(coop.players[0]);enterCircuitRoom(id);arcadeDismissRules();
      state.gClassChoice=null;state.arcadeInputLock=0;state.phase='combat';enemies=[];
      const q=coop.players[1];q.deadT=0;q.lives=3;q.vehicle=null;q.rollT=0;
      let edge=BOUNDS.r;q.y=300;
      if(id==='gauntlet'){const wall=gWalls().find(w=>w.x>BOUNDS.l+50);edge=wall.x-q.r;q.y=wall.y+wall.h/2;}
      if(id==='halo'){const wall=hState().cover[0];edge=wall.x-wall.w/2-q.r;q.y=wall.y;}
      q.x=edge-15;coopPrepareMotion(q,true);coop.role='client';coop.myId=1;coopSwitch(q);coopResetPrediction(q.motionEpoch);
      const start=q.x;let authoritative;
      for(let i=0;i<5;i++){coopCaptureMotion(STEP,input);if(i===1)authoritative=structuredClone(q);}
      const old=structuredClone(q),expected=q.x;Object.assign(q,authoritative);q.motionAck=2;
      coopReconcileMotion(q,old,false);
      rows.push({id,start,edge,expected,x:q.x,pending:coop.prediction.pending.map(c=>c.seq),ack:coop.prediction.ack});
    }
    return rows;
  });
  for(const row of rows){
    expect(row.x,row.id).toBeCloseTo(row.expected,9);expect(row.x,row.id).toBeGreaterThan(row.start);
    expect(row.x,row.id).toBeLessThanOrEqual(row.edge+.001);expect(row.pending).toEqual([3,4,5]);expect(row.ack).toBe(2);
  }
});

test('vehicle replay preserves acceleration, synchronized poses and boundary braking',async({game})=>{
  await combat(game,2);
  const rows=await run(game,()=>{
    const q=coop.players[1],input={mx:1,my:0,angle:.4,firing:false},rows=[];
    for(const type of ['tank','jeep','helicopter']){
      coop.role='host';q.x=300;q.y=300;q.rollT=0;q.vehicle={type,x:300,y:300,vx:0,vy:0,walk:0,aim:0,heading:0};
      coopPrepareMotion(q,true);coop.role='client';coop.myId=1;coopSwitch(q);coopResetPrediction(q.motionEpoch);
      let authoritative;for(let i=0;i<5;i++){coopCaptureMotion(STEP,input);if(i===1)authoritative=structuredClone(q);}
      const old=structuredClone(q),expected={x:q.x,vx:q.vehicle.vx,walk:q.walk};Object.assign(q,authoritative);q.motionAck=2;
      coopReconcileMotion(q,old,false);
      const replay={x:q.x,vx:q.vehicle.vx,walk:q.walk,synced:q.vehicle.x===q.x&&q.vehicle.y===q.y&&q.vehicle.walk===q.walk};
      q.x=BOUNDS.r-.1;q.vehicle.vx=100;coopPredict(STEP,input,true);
      rows.push({type,expected,replay,distance:expected.x-300,speed:VEHICLE_STATS[type].drive,
        boundary:{x:q.x,right:BOUNDS.r,vx:q.vehicle.vx,vehicleX:q.vehicle.x}});
    }
    return rows;
  });
  for(const row of rows){
    expect(row.replay.x).toBeCloseTo(row.expected.x,9);expect(row.replay.vx).toBeCloseTo(row.expected.vx,9);
    expect(row.replay.walk).toBeCloseTo(row.expected.walk,9);expect(row.replay.synced).toBe(true);
    expect(row.distance).toBeCloseTo(row.type==='helicopter'?3:row.speed*5/60,9);
    expect(row.boundary).toEqual({x:row.boundary.right,right:row.boundary.right,vx:0,vehicleX:row.boundary.right});
  }
});

test('roll replay expires before movement and cannot fire weapons or advance their timers',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const q=coop.players[1];q.perk='H';q.x=300;q.y=300;q.rollT=.025;q.rollAim=0;q.fireT=.4;
    coopPrepareMotion(q,true);coop.role='client';coop.myId=1;coopSwitch(q);coopResetPrediction(q.motionEpoch);
    const input={mx:0,my:0,angle:0,firing:true};let authoritative;
    for(let i=0;i<5;i++){coopCaptureMotion(STEP,input);if(i===1)authoritative=structuredClone(q);}
    const old=structuredClone(q);Object.assign(q,authoritative);q.motionAck=2;
    const before={shots:state.shots,bullets:bullets.length,record:JSON.stringify(q.record),fire:q.fireT,weapon:q.weaponT,lives:q.lives};
    coopReconcileMotion(q,old,false);
    return{x:q.x,roll:q.rollT,pending:coop.prediction.pending.length,before,
      after:{shots:state.shots,bullets:bullets.length,record:JSON.stringify(q.record),fire:q.fireT,weapon:q.weaponT,lives:q.lives}};
  });
  expect(result.x).toBeCloseTo(300+560/60,9);expect(result.roll).toBe(0);expect(result.pending).toBe(3);expect(result.after).toEqual(result.before);
});

test('replay resolves Drift, ink and train collisions without changing their worlds',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const enter=id=>{
      coop.role='host';coop.myId=0;coopSwitch(coop.players[0]);enterCircuitRoom(id);arcadeDismissRules();
      state.arcadeInputLock=0;state.phase='combat';xData().ready=0;xData().stage='objective';enemies=[];
      const q=coop.players[1];coopPrepareMotion(q,true);coop.role='client';coop.myId=1;coopSwitch(q);return q;
    },input={mx:0,my:0,angle:0,firing:true};
    enter('drift');p.x=300;p.y=200;p.xVX=100;p.xVY=0;xData().rocks=[{x:320,y:200,r:24,vx:0,vy:0,owner:-1}];
    const rock=JSON.stringify(xData().rocks);coopPredict(STEP,input,true);
    const drift={unchanged:JSON.stringify(xData().rocks)===rock,bounced:p.xVX<0};
    enter('paint');p.x=220;p.y=220;p.xDashT=.2;p.xDashAim=0;xData().paint.fill(0);coopPredict(STEP,input,true);
    const paint={unchanged:xData().paint.every(n=>n===0),moved:p.x>220};
    enter('train');p.x=50;p.y=50;p.invuln=p.shield=p.invulnerabilityT=0;const lives=state.lives,stats=JSON.stringify(xData().stats);
    coopPredict(STEP,input,true);const train={safe:p.x===100&&p.y===344,lives:state.lives===lives,stats:JSON.stringify(xData().stats)===stats};
    return{drift,paint,train};
  });
  expect(result).toEqual({drift:{unchanged:true,bounced:true},paint:{unchanged:true,moved:true},train:{safe:true,lives:true,stats:true}});
});

test('real snapshot reconciliation removes acknowledged inputs, preserves presentation and snaps a new generation',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const q=coop.players[1];q.x=200;q.y=350;coop.runEpoch=7;coopPrepareMotion(q,true);
    const initial=JSON.parse(coopSnapshot(true));coop.role='client';coop.myId=1;coop.lastSnapshot=0;coop.remoteMode=null;
    coopReceiveState(structuredClone(initial));
    for(let i=0;i<5;i++)coopCaptureMotion(STEP,{mx:1,my:0,angle:0,firing:false});
    const shown=coopRenderPosition(p).x,next=structuredClone(initial);next.seq++;next.sentAt+=50;
    const mine=next.players.find(q=>q.pid===1);mine.motionAck=2;mine.x=200+2*205/60-1;
    coopReceiveState(structuredClone(next));
    const reconciled={x:p.x,shown:coopRenderPosition(p).x,pending:coop.prediction.pending.map(c=>c.seq),ack:coop.prediction.ack,error:coop.visualError.x};
    coopReceiveState(structuredClone(initial));const stale={x:p.x,seq:coop.lastSnapshot,pending:coop.prediction.pending.length};
    next.seq++;next.sentAt+=50;mine.motionEpoch++;mine.motionAck=0;mine.x=700;coopReceiveState(next);
    return{shown,reconciled,stale,reset:{x:p.x,pending:coop.prediction.pending.length,error:coop.visualError,epoch:coop.prediction.epoch,current:p.motionEpoch}};
  });
  expect(result.reconciled.x).toBeCloseTo(200+5*205/60-1,9);expect(result.reconciled.shown).toBeCloseTo(result.shown,9);
  expect(result.reconciled).toMatchObject({pending:[3,4,5],ack:2});expect(result.reconciled.error).toBeCloseTo(1,9);
  expect(result.stale.x).toBe(result.reconciled.x);expect(result.stale.pending).toBe(3);
  expect(result.reset).toEqual({x:700,pending:0,error:{x:0,y:0},epoch:result.reset.current,current:result.reset.current});
});

test('local presentation and camera offsets leave player and vehicle simulation untouched after rendering',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const q=coop.players[1];q.x=300;q.y=300;q.vehicle={type:'helicopter',x:300,y:300,vx:35,vy:0,walk:0,aim:0,heading:0,ttl:60,hp:1};
    coopPrepareMotion(q,true);coop.role='client';coop.myId=1;coopSwitch(q);coopResetPrediction(q.motionEpoch);coop.visualError={x:20,y:-10};
    cameraChoices.landscape='near';cameraChoices.portrait='near';cameraMotion.ready=false;
    const before={x:q.x,y:q.y,vehicle:JSON.stringify(q.vehicle),record:JSON.stringify(q.record)},originalVehicle=q.vehicle;
    let drawPose;const draw=drawUnit;drawUnit=function(unit,kind){if(kind==='player'&&unit.pid===1)drawPose={x:unit.x,y:unit.y};return draw(unit,kind);};
    try{render();}finally{drawUnit=draw;}
    const after={x:q.x,y:q.y,vehicle:JSON.stringify(q.vehicle),record:JSON.stringify(q.record)};
    return{before,after,drawPose,focus:cameraTarget().focus,shown:coopRenderPosition(q),sameVehicle:q.vehicle===originalVehicle,rendering:coop.rendering};
  });
  expect(result.after).toEqual(result.before);expect(result.sameVehicle).toBe(true);expect(result.rendering).toBe(false);
  expect(result.drawPose).toEqual({x:320,y:290});expect(result.focus).toEqual({x:320,y:290});expect(result.shown).toEqual({x:320,y:290});
});
