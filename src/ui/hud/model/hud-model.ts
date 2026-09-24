// What the HUD shows, as plain text worked out from the World: a pure function, so the view only compares strings and
// writes the ones that changed. Room-specific lines come from the active room's hud hook, never from room ids.
import {CIRCUIT_ROUTE} from '../../../content/content-api.ts';
import {money} from '../../../core/core-api.ts';
import {ACTION_PERKS, BOOSTS, GIFT_TIER_COLORS, bonusValue, canSwitchGun, giftBonusText, giftDetail, hostileCount,
  incomingSeconds, peekRecord, perksEnabled, roomEntry, secretStatus, weaponColor, weaponLabel, weaponName,
  type BoostId, type Player, type RoomHud, type RoomKey, type Sim} from '../../../sim/sim-api.ts';
import {cardText} from '../card/rule-card.ts';

export interface BossModel { name: string; fill: number; phase: string; color: string }
export interface GiftChoice { index: number; name: string; icon: string; value: string; tier: number; color: string }
export interface GiftModel { mine: GiftChoice[]; seconds: number; waiting: boolean }
export interface ActionModel { label: string; aria: string; exit: boolean }

export interface HudModel {
  score: string; hp: string; hpLabel: string;
  weapon: string; weaponColor: string;
  protection: string; protectionKind: '' | 'pickup' | 'vehicle';
  bonusSummary: string; bonusRows: [string, string][];
  objective: string;
  secret: string;                // live progress toward this room's secret, '' once found or missed
  boss: BossModel | null; bossHint: string; prompt: string;
  fields: [string, string][];
  action: ActionModel | null;
  keys: RoomKey[];
  perk: {label: string; aria: string; enabled: boolean} | null;
  gifts: GiftModel | null;
  out: boolean;                  // this player is down (co-op: waiting to be revived)
  gun: boolean;                  // E would switch to another own gun (the touch GUN button)
}

const VEHICLE_LABEL: Record<string, string> = {jeep: 'JEEP', helicopter: 'HUEY', tank: 'TANK'};
const BOOST_IDS = Object.keys(BOOSTS) as BoostId[];

// Seconds to one decimal, never showing 0.0 while time is left.
export const tenths = (t: number): string => (Math.ceil(t * 10 - 1e-6) / 10).toFixed(1);

function protection(p: Player): {text: string; kind: '' | 'pickup' | 'vehicle'} {
  const pickup = p.invulnerabilityT, ride = p.vehicle?.entryInvulnT ?? 0;
  if (p.hp <= 0 || (pickup <= 0 && ride <= 0)) return {text: '', kind: ''};
  return pickup >= ride ? {text: `INVULNERABLE / ${tenths(pickup)}s`, kind: 'pickup'} :
    {text: `VEHICLE SAFE / ${tenths(ride)}s`, kind: 'vehicle'};
}

function weaponText(s: Sim, p: Player): {text: string; color: string} {
  if (p.vehicle) {
    return {text: `${VEHICLE_LABEL[p.vehicle.type] ?? 'RIDE'} / ${Math.ceil(p.vehicle.ttl)}s`, color: '#6ef1d2'};
  }
  let text = weaponLabel(s, p);
  if (p.storedWeapon && !/STORED/.test(text)) text += ` / ${weaponName(p.storedWeapon)} STORED`;
  return {text, color: weaponColor(p.weapon)};
}

// The shared objective for rooms without their own: gifts, open doors, the wave, a prize room's timer.
function sharedObjective(s: Sim, p: Player): string {
  const w = s.w, gifts = w.team.gifts.filter(g => !g.taken);
  if (w.phase === 'intermission' && gifts.length) {
    const mine = gifts.some(g => g.owner === p.pid);
    return `${mine ? 'PICK YOUR BONUS' : 'WAITING FOR TEAM'} / ${Math.max(0, Math.ceil(w.team.giftT))}s`;
  }
  const portal = w.circuit.portals?.[0];
  if (portal) return `CLEAR / ${portal.label}`;
  if (w.phase === 'combat') {
    const incoming = incomingSeconds(w);
    return incoming > 0 ? `INCOMING ${Math.ceil(incoming)}s` : `${hostileCount(s)} LEFT`;
  }
  if (w.phase === 'bonus' || w.phase === 'secretBonus') return `${Math.max(0, Math.ceil(w.team.bonusT))}s`;
  return '';
}

// "3/9 DEAD AIR / INCOMING 42s". The route position and room name stay even when there is no objective.
export function objectiveLine(s: Sim, p: Player, roomHud: RoomHud | null): string {
  const w = s.w, id = w.circuit.current, entry = roomEntry(s, id);
  const shared = sharedObjective(s, p);
  const objective = w.phase === 'intermission' || w.circuit.portals?.length ? shared : roomHud?.objective || shared;
  const stage = w.config.kind === 'editor' ? -1 : (CIRCUIT_ROUTE as readonly string[]).indexOf(id);
  const head = `${stage >= 0 ? `${stage + 1}/9 ` : ''}${entry.short}`;
  return objective ? `${head} / ${objective}` : head;
}

const SECRET_MISSED = 'MISSED THIS RUN'; // secretStatus' words for a secret lost this run

// "SECRET · 12/160 KILLS / 0/0 HITS / 31/60s" while this room's secret can still be earned; '' once it is found or
// missed, in a room without one, and where no secret door opens (an editor test, Dev Mode's tour).
export function secretLine(s: Sim): string {
  const w = s.w, id = w.circuit.current, r = peekRecord(w, id);
  if (w.config.kind === 'editor' || w.config.tour || !roomEntry(s, id).secret) return '';
  if (r.secretUnlocked || r.secretVisited || r.secretChecked) return '';
  const status = secretStatus(s, id);
  return status && status !== SECRET_MISSED ? `SECRET · ${status}` : '';
}

// The context prompt as this player reads it: on touch, keys become the buttons' names, as on the rule card.
export const promptText = (m: HudModel, touch: boolean): string => cardText(m.prompt, touch, m.keys);

function bossModel(hud: RoomHud | null): BossModel | null {
  const b = hud?.boss;
  if (!b || b.max <= 0) return null;
  return {name: b.name, fill: Math.max(0, Math.min(1, b.hp / b.max)), phase: `PHASE ${b.phase}/${b.phases}`,
    color: b.color || '#ff678d'};
}

function giftModel(s: Sim, p: Player): GiftModel | null {
  const w = s.w;
  if (w.phase !== 'intermission') return null;
  const open = w.team.gifts.filter(g => !g.taken);
  if (!open.length) return null;
  const mine = w.team.gifts.filter(g => g.owner === p.pid).map((g, index) => ({g, index})).filter(x => !x.g.taken)
    .map(({g, index}) => {
      const tier = Math.max(1, Math.min(5, g.tier));
      return {index, name: BOOSTS[g.boost].name, icon: BOOSTS[g.boost].icon, tier,
        color: GIFT_TIER_COLORS[tier - 1] ?? '#ffffff', value: giftDetail(s, p, g.boost, tier)};
    });
  return {mine, seconds: Math.max(0, Math.ceil(w.team.giftT)), waiting: mine.length === 0};
}

function actionModel(p: Player, hud: RoomHud | null): ActionModel | null {
  if (p.vehicle) return {label: 'EXIT', aria: 'Leave vehicle', exit: true};
  const label = hud?.action ?? '';
  return label ? {label, aria: `Room action: ${label}`, exit: false} : null;
}

const PERK_ARIA: Record<string, string> = {
  A: 'Use stored screen wipe', B: 'Throw equipped weapon and equip stored weapon',
  C: 'Instantly pull in items inside the flash range', H: 'Tactical roll',
};

function perkModel(s: Sim, p: Player): HudModel['perk'] {
  if (!perksEnabled(s)) return null;
  const perk = p.perks.find(id => ACTION_PERKS.includes(id));
  if (perk === 'A') return {label: 'USE WIPE', aria: PERK_ARIA.A as string, enabled: p.wipes > 0};
  if (perk === 'B') return {label: 'THROW + SWAP', aria: PERK_ARIA.B as string, enabled: !!p.storedWeapon};
  if (perk === 'C') {
    return {label: p.pullCD > 0 ? `${Math.ceil(p.pullCD)}s` : 'PULL', aria: PERK_ARIA.C as string,
      enabled: p.pullCD <= 0};
  }
  if (perk === 'H') {
    return {label: p.rollCD > 0 ? `${p.rollCD.toFixed(1)}s` : 'ROLL', aria: PERK_ARIA.H as string,
      enabled: p.rollCD <= 0};
  }
  return null; // D-G are passive: no button
}

export function hudModel(s: Sim, p: Player): HudModel {
  const w = s.w, roomHud = s.room?.hud?.(s, p) ?? null;
  const weapon = weaponText(s, p), prot = protection(p);
  const bonusRows = BOOST_IDS.map(id => [BOOSTS[id].stat, giftBonusText(id, bonusValue(s, p, id))] as
    [string, string]);
  return {
    score: money(w.team.score) + (w.team.mult > 1 ? ` ×${w.team.mult}` : ''),
    hp: `${p.hp}/${p.maxHp}`, hpLabel: `${p.hp} of ${p.maxHp} HP`,
    weapon: weapon.text, weaponColor: weapon.color, protection: prot.text, protectionKind: prot.kind,
    bonusSummary: `BONUSES · ${p.bonusCount}`, bonusRows,
    objective: objectiveLine(s, p, roomHud), secret: secretLine(s),
    boss: bossModel(roomHud), bossHint: roomHud?.bossHint ?? '', prompt: roomHud?.prompt ?? '',
    fields: roomHud?.fields ?? [],
    action: actionModel(p, roomHud), keys: s.room ? [...s.room.keys] : [],
    perk: perkModel(s, p), gifts: giftModel(s, p), out: p.hp <= 0, gun: canSwitchGun(s, p),
  };
}
