import { test, expect, run, combat } from './helpers/game.mjs';

const themes=['geometry','gauntlet','tilt','robotron','halo','powder','haunted','paint','drift','train'];

for(const theme of themes)test(`${theme} disables all eight starting perks and retains earned stats`,async({game})=>{
  const rows=await game.evaluate(theme=>window.__gameTest(`(()=>{
    const rows=[];
    for(const code of Object.keys(STARTING_PERKS)){
      coopBase.resetRun(false);state.mode='play';state.phase='combat';state.perk=code;state.nukes=1;
      state.boosts={damage:1,rate:1,speed:1,ammo:1,magnet:1};
      pickupSpecialWeapon('laser');pickupSpecialWeapon('rapid');
      p.rollT=.3;state.pullT=.1;state.pullReadyT=1;
      enterCircuitRoom(${JSON.stringify(theme)});
      if(state.gClassChoice?.active)gChoiceFinish();arcadeDismissRules();state.arcadeInputLock=0;
      if(isX())xData().ready=0;if(isHalo())hState().ready=0;state.phase='combat';
      p.deadT=0;p.vehicle=null;enemies=[];pickups=[];
      const blocked=[canUsePerkAction(),usePerkAction(),useNuke(false),throwEquippedWeapon(),activateLongPull(),activateTacticalRoll()];
      pickupSpecialWeapon('rapid');pickupSpecialWeapon('laser');pickupSpecialWeapon('laser');
      const before=p.weaponT;tickSpecialWeapons(.5);
      const row={code,selected:state.perk,effective:currentPerk(),blocked,capacity:wipeCapacity(),roll:p.rollT,pull:state.pullT,
        weapon:p.weapon,level:specialistLevel(),stored:p.storedWeapon,slots:p.weaponSlots.length,elapsed:before-p.weaponT,
        stats:Object.fromEntries(Object.keys(BOOSTS).map(id=>[id,boostStacks(id)])),gift:giftDetail('damage')};
      if(isHalo()){
        p.hGuns=[hNewGun('assault'),hNewGun('plasmaPistol')];p.hSlot=0;p.hSwapCD=p.fireT=0;bullets=[];
        firePlayer(0);row.halo={guns:p.hGuns.length,ammo:p.hGuns.map(g=>g.ammo),shots:bullets.length,infinite:hInfiniteAmmo()};
        const rack={id:++uid,x:p.x,y:p.y,gun:'assault',t:0};hState().racks=[rack];p.hSwapCD=0;if(!hAction('take'))throw Error('Rack was not collected');row.halo.level=hGunLevel(hGun());
      }
      updateHUD(true);refreshBoostPanel();row.label=$('bombsLabel').textContent;row.panel=$('runBoosts').textContent;
      rows.push(row);
    }
    return rows;
  })()`),theme);
  expect(rows).toHaveLength(8);
  for(const row of rows){
    expect(row).toMatchObject({selected:row.code,effective:null,blocked:[false,false,false,false,false,false],capacity:0,roll:0,pull:0,
      weapon:'laser',level:1,stored:null,slots:0,elapsed:.5,stats:{damage:1,rate:1,speed:1,ammo:1,magnet:1},gift:'+20% DAMAGE',label:'STARTING PERKS OFF'});
    expect(row.panel).toContain('STARTING PERKS DISABLED');expect(row.panel).toContain('+20%');
    expect(row.panel).not.toMatch(/DOUBLE BENEFIT|LV [23]|NO TIME LIMIT/);
    if(theme==='halo')expect(row.halo).toEqual({guns:2,ammo:[35,113],shots:1,infinite:false,level:1});
  }
  await expect(game.locator('#touchPulse')).toBeHidden();
});

test('theme routes suspend the loadout until an ordinary room, including secret returns',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='E';pickupSpecialWeapon('laser');pickupSpecialWeapon('rapid');pickupSpecialWeapon('rocket');
    const original=structuredClone(p.weaponSlots);enterCircuitRoom('paint');arcadeDismissRules();state.arcadeInputLock=0;
    pickupSpecialWeapon('rocket');tickSpecialWeapons(1);
    const saved=structuredClone(p.themeOriginal.weaponSlots);enterCircuitRoom('backlot');const secret=currentPerk();
    enterCircuitRoom('paint');const back=currentPerk();enterCircuitRoom('halo');const next=currentPerk();
    enterCircuitRoom('last');const restored={perk:currentPerk(),slots:p.weaponSlots,backup:p.themeOriginal};
    return{original,saved,secret,back,next,restored};
  });
  expect(result.saved).toEqual(result.original);expect([result.secret,result.back,result.next]).toEqual([null,null,null]);
  expect(result.restored).toEqual({perk:'E',slots:result.original,backup:null});
});

test('all themed secret rooms disable perks, while ordinary broadcast rooms retain them',async({game})=>{
  await combat(game);
  const result=await run(game,()=>({
    themed:MENU_THEMES.map(t=>[t.id,startingPerksEnabled(t.id)]),
    secrets:Object.entries(SECRETS).filter(([,s])=>THEMED_ROOMS.has(s.parent)).map(([id])=>[id,startingPerksEnabled(id)]),
    ordinary:[...Object.keys(ROOMS),...Object.keys(SECRETS)].filter(id=>!THEMED_ROOMS.has(id)&&!THEMED_ROOMS.has(SECRETS[id]?.parent)).map(id=>[id,startingPerksEnabled(id)])
  }));
  expect(result.themed).toHaveLength(10);expect(result.secrets.length).toBeGreaterThan(0);
  for(const [,enabled]of [...result.themed,...result.secrets])expect(enabled).toBe(false);
  for(const [,enabled]of result.ordinary)expect(enabled).toBe(true);
});

test('Double Deal retains bonuses already earned and does not double theme gifts retroactively',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const [host,guest]=coop.players;coopWith(host,()=>state.perk='G');coopWith(guest,()=>state.perk='A');
    const gifts=()=>{for(const type of Object.keys(BOOSTS)){
      state.phase='intermission';state.giftChosen=false;sponsorGifts=[{type,lock:0,x:480,y:280,sponsor:'TEST'}];chooseSponsorGift(sponsorGifts[0]);
    }};
    const stats=()=>coop.players.map(q=>Object.keys(BOOSTS).map(id=>boostStacks(id,q)));
    coopWith(guest,gifts);const outside=stats();enterCircuitRoom('powder');const entering=stats();
    arcadeDismissRules();state.arcadeInputLock=0;coopWith(guest,gifts);const inside=stats();
    const packet=JSON.parse(coopSnapshot()),valid=packet.players.every(coopInventoryValid);
    enterCircuitRoom('last');const returned=stats();coopWith(guest,gifts);const next=stats();
    state.mode='end';continueGame();const continued=stats();
    return{outside,entering,inside,returned,next,continued,valid,bonuses:coop.players.map(q=>q.giftBonus)};
  });
  const counts=(a,b)=>[Array(5).fill(a),Array(5).fill(b)];
  expect(result.outside).toEqual(counts(2,1));expect(result.entering).toEqual(counts(2,1));
  expect(result.inside).toEqual(counts(3,2));expect(result.returned).toEqual(counts(3,2));
  expect(result.next).toEqual(counts(5,3));expect(result.continued).toEqual(counts(5,3));expect(result.valid).toBe(true);
  expect(Object.values(result.bonuses[0])).toEqual(Array(5).fill(2));expect(result.bonuses[1]).toEqual({});
});

test('death discards the suspended loadout but preserves earned stats and chosen perk',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='F';pickupSpecialWeapon('laser');pickupSpecialWeapon('laser');state.boosts.damage=2;
    enterCircuitRoom('paint');arcadeDismissRules();state.arcadeInputLock=0;xData().ready=0;
    p.invuln=p.shield=p.invulnerabilityT=0;hitPlayer(1000);
    const dead={backup:p.themeOriginal,stats:boostStacks('damage'),selected:state.perk};
    enterCircuitRoom('last');return{dead,weapon:p.weapon,level:p.weaponLevel,effective:currentPerk(),stats:boostStacks('damage')};
  });
  expect(result).toEqual({dead:{backup:null,stats:2,selected:'F'},weapon:'blaster',level:1,effective:'F',stats:2});
});

test('co-op snapshots reject malformed stored stats and suspended theme inventories',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const packet=JSON.parse(coopSnapshot()),q=packet.players[0];
    const invalid=[{giftBonus:{damage:-1}},{giftBonus:{damage:Infinity}},{giftBonus:{unknown:2}},{giftBonus:[]},
      {themeOriginal:{weapon:'bad'}},{themeOriginal:{weapon:'laser',themeOriginal:{weapon:'laser'}}}];
    return{valid:coopInventoryValid(q),invalid:invalid.map(fields=>coopInventoryValid({...q,...fields}))};
  });
  expect(result).toEqual({valid:true,invalid:[false,false,false,false,false,false]});
});
