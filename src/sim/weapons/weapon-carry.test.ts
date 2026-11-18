import {describe, expect, it} from 'vitest';
import {lineText} from '../../lang/lang-api.ts';
import {newBuild, veteranBuild} from '../contestant/contestant-build.ts';
import {fakeRoom, frame, stepN, testEnemy, testSim} from '../players/player-test-kit.ts';
import {switchRoomPerks} from '../perks/perks.ts';
import {routeConfig, runPlayer} from '../run/run-config.ts';
import {createWorld} from '../world/world-new.ts';
import {carryIntoRoom, homeGun, switchGun} from './weapon-carry.ts';
import {pickupSpecialWeapon, tickSpecialWeapons, weaponLabel, weaponSeconds} from './weapons.ts';
import type {Sim} from '../world/sim-context.ts';

const fire = (aim = 0) => frame({aim, fire: true});
const SPECIALS = ['minigun', 'flame', 'spread', 'rocket', 'laser', 'rapid'] as const;

// A test World whose first contestant is the Veteran (handgun, shotgun, SMG and rifle).
function veteran(o: Parameters<typeof testSim>[0] = {}): Sim {
  const s = testSim(o), p = s.w.players[0];
  if (!p) throw new Error('player');
  p.guns = [...veteranBuild().guns];
  return s;
}

describe('a contestant\'s own guns', () => {
  it('every contestant starts with the handgun; the Veteran with four guns', () => {
    const w = createWorld(routeConfig([runPlayer('A', [], newBuild()), runPlayer('B', [], veteranBuild())]), 3);
    expect(w.players.map(p => [p.weapon, p.guns])).toEqual([
      ['blaster', ['blaster']], ['blaster', ['blaster', 'shotgun', 'smg', 'rifle']]]);
    expect(lineText(weaponLabel(testSim(), w.players[0]!))).toBe('HANDGUN');
  });

  it('the shotgun fires six short-lived pellets, the SMG a shaky stream, the rifle through one enemy', () => {
    const s = veteran(), p = s.w.players[0]!;
    switchGun(s, p);
    expect(p.weapon).toBe('shotgun');
    p.fireT = 0;
    stepN(s, 1, [fire()]);
    expect(s.w.bullets.length).toBe(6);
    expect(s.w.bullets.every(b => b.t < 0.5)).toBe(true);
    s.w.bullets.length = 0;
    switchGun(s, p); p.fireT = 0;
    stepN(s, 60, [fire()]);
    expect(p.weapon).toBe('smg');
    expect(p.stats.shots - 6).toBeGreaterThan(14);
    s.w.bullets.length = 0;
    switchGun(s, p); p.fireT = 0;
    stepN(s, 1, [fire()]);
    expect(s.w.bullets[0]).toMatchObject({weapon: 'rifle', pierce: 1});
  });

  it('E on foot switches to the next own gun the room allows; not with a special in hand, nor in a vehicle', () => {
    const gauntlet = fakeRoom('gauntlet', {perksOff: true}, {arms: {guns: [...SPECIALS], vehicles: []}});
    const s = veteran({rooms: [gauntlet]}), p = s.w.players[0]!;
    stepN(s, 1, [frame({exit: 1})]);
    expect(p.weapon).toBe('shotgun');
    expect(p.guns).toEqual(['shotgun', 'smg', 'rifle', 'blaster']);
    pickupSpecialWeapon(s, p, 'laser');
    expect(switchGun(s, p)).toBe(false);
    for (let i = 0; i < 7 * 60 + 1; i++) tickSpecialWeapons(s, p);
    expect(p.weapon).toBe('shotgun');                // a special runs out to the own gun in hand
    s.room = gauntlet;
    expect(homeGun(s, p)).toBe('blaster');           // the Gauntlet allows none of the own guns but its own
    carryIntoRoom(s, p);
    expect(p.weapon).toBe('blaster');
    expect(switchGun(s, p)).toBe(false);
  });
});

describe('carrying weapons through a door', () => {
  it('keeps the guns the new room allows, with their time; the rest become its own gun', () => {
    const ringfall = fakeRoom('ringfall', {perksOff: true}, {arms: {guns: [], vehicles: []}});
    const robotron = fakeRoom('robotron', {perksOff: true}, {arms: {guns: [...SPECIALS], vehicles: []}});
    const s = veteran({rooms: [ringfall, robotron]}), p = s.w.players[0]!;
    pickupSpecialWeapon(s, p, 'rocket');
    for (let i = 0; i < 60; i++) tickSpecialWeapons(s, p);
    s.room = robotron;
    carryIntoRoom(s, p);
    expect(p.weapon).toBe('rocket');
    expect(p.weaponT).toBeCloseTo(6, 9);
    s.room = ringfall;
    carryIntoRoom(s, p);
    expect(p.weapon).toBe('blaster');
    switchGun(s, p);
    expect(p.weapon).toBe('blaster');
    s.room = null;                                   // a route room allows every gun
    p.weapon = 'rifle';
    carryIntoRoom(s, p);
    expect(p.weapon).toBe('rifle');
    s.room = robotron;
    carryIntoRoom(s, p);
    expect(p.weapon).toBe('blaster');                // the rifle becomes the pulse rifle, Robotron's own gun
  });

  it("Ripley's other specials go the same way, and come back where perks work again", () => {
    const tilt = fakeRoom('tilt', {perksOff: true}, {arms: {guns: ['spread'], vehicles: []}});
    const s = testSim({perks: ['ripleys'], rooms: [tilt]}), p = s.w.players[0]!;
    pickupSpecialWeapon(s, p, 'spread'); pickupSpecialWeapon(s, p, 'minigun');
    s.w.circuit.current = 'tilt'; s.room = tilt;
    switchRoomPerks(s, 'money');
    expect([p.weapon, p.weaponSlots, p.savedInventory?.weaponSlots.map(q => q.type)]).toEqual(['spread', [],
      ['spread']]);
    const t = testSim({perks: ['ripleys'], rooms: [tilt]}), q = t.w.players[0]!;
    pickupSpecialWeapon(t, q, 'spread'); pickupSpecialWeapon(t, q, 'rocket');
    t.w.circuit.current = 'tilt'; t.room = fakeRoom('tilt', {perksOff: true});
    switchRoomPerks(t, 'money');
    t.w.circuit.current = 'motor'; t.room = null;
    switchRoomPerks(t, 'tilt');
    expect([q.weapon, q.weaponSlots.map(slot => slot.type)]).toEqual(['spread', ['spread', 'rocket']]);
  });
});

describe('Challenge Cards on guns', () => {
  it('Garage Sale Weapons: a jammed gun stops firing until any three presses', () => {
    const s = testSim({cards: ['garageSale']}), p = s.w.players[0]!;
    enemyWall(s);
    let shots = 0;
    for (let i = 0; i < 3000 && p.jam === 0; i++) { stepN(s, 1, [fire()]); shots = p.stats.shots; }
    expect(p.jam).toBe(3);
    expect(lineText(weaponLabel(s, p))).toBe('HANDGUN JAMMED / PRESS ANY BUTTON ×3');
    stepN(s, 30, [fire()]);
    expect(p.stats.shots).toBe(shots);               // held trigger: no shots, no presses
    stepN(s, 1, [frame({action: 1})]);
    stepN(s, 1, [frame({exit: 1})]);
    expect(p.jam).toBe(1);
    stepN(s, 1, [fire()]);                           // pulling the trigger again counts
    expect(p.jam).toBe(0);
    expect(p.weapon).toBe('blaster');                // E cleared the jam instead of switching guns
  });

  it('a Weapon Duration penalty shortens specials, never below 1 second', () => {
    const s = testSim({cards: ['shadyVendors']}), p = s.w.players[0]!;
    expect(weaponSeconds(s, p, 'rocket')).toBe(4);
    p.base.ammo = -30;
    expect(weaponSeconds(s, p, 'rocket')).toBe(1);
    expect(testSim({cards: ['lockedLoaded']}).w.players[0]!.base.ammo).toBe(5);
  });
});

function enemyWall(s: Sim): void { for (let y = 100; y < 460; y += 40) testEnemy(s, 900, y, 1e9); }
