// What the HUD shows, as plain text worked out from the World: a pure function, so the view only compares strings and
// writes the ones that changed. Room-specific lines come from the active room's hud hook, never from room ids. The
// simulation's words arrive as lines (LineRefs) and are put in the player's language here.
import {money, type LineRef} from '../../../core/core-api.ts';
import {lineText, upper} from '../../../lang/lang-api.ts';
import {BOOSTS, GIFT_TIER_COLORS, boostName, boostStat, bonusValue, canSwitchGun, giftBonusText, giftDetail,
  hostileCount, incomingSeconds, peekRecord, perkButton, perkReadout, perksEnabled, roomEntry, roomShort, secretStatus,
  vehicleName, weaponColor, weaponLabel, type BoostId, type Player, type RoomHud,
  type Sim} from '../../../sim/sim-api.ts';

export interface BossModel { name: string; fill: number; phase: string; color: string }
export interface GiftChoice { index: number; name: string; icon: string; value: string; tier: number; color: string }
export interface GiftModel { mine: GiftChoice[]; seconds: number; waiting: boolean }
export interface ActionModel { label: string; aria: string; exit: boolean }

export interface HudModel {
  score: string; hp: string; hpLabel: string;
  weapon: string; weaponColor: string;
  protection: string; protectionKind: '' | 'pickup' | 'vehicle' | 'perk';
  bonusSummary: string; bonusRows: [string, string][];
  objective: string;
  secret: string;                // live progress toward this room's secret, '' once found or missed
  boss: BossModel | null; bossHint: string; prompt: string;
  fields: [string, string][];
  action: ActionModel | null;
  keys: {bit: number; label: string}[]; // the room's own keys, by their touch buttons' names
  perk: {label: string; aria: string; enabled: boolean} | null;
  gifts: GiftModel | null;
  out: boolean;                  // this player is down (co-op: waiting to be revived)
  gun: boolean;                  // E would switch to another own gun (the touch GUN button)
}

const BOOST_IDS = Object.keys(BOOSTS) as BoostId[];
// A room's own HUD words (lines); its hint and prompt show in capitals, made here so key names follow the language.
const words = (v: LineRef | null | undefined): string => (v ? lineText(v) : '');
const shout = (v: LineRef | null | undefined): string => (v ? upper(lineText(v)) : '');

// Seconds to one decimal, never showing 0.0 while time is left.
export const tenths = (t: number): string => (Math.ceil(t * 10 - 1e-6) / 10).toFixed(1);

// Timed protection first; otherwise what a perk has in store (Sneaky unseen, Rip and Tear's Adrenaline).
function protection(s: Sim, p: Player): {text: string; kind: HudModel['protectionKind']} {
  const pickup = p.invulnerabilityT, ride = p.vehicle?.entryInvulnT ?? 0;
  if (p.hp <= 0) return {text: '', kind: ''};
  if (pickup <= 0 && ride <= 0) {
    const perk = perkReadout(s, p);
    return {text: perk ? lineText(perk) : '', kind: perk ? 'perk' : ''};
  }
  return pickup >= ride ? {text: `INVULNERABLE / ${tenths(pickup)}s`, kind: 'pickup'} :
    {text: `VEHICLE SAFE / ${tenths(ride)}s`, kind: 'vehicle'};
}

// The gun, or the vehicle and its time left (a Pilot's never runs out).
function weaponText(s: Sim, p: Player): {text: string; color: string} {
  const v = p.vehicle;
  if (!v) return {text: lineText(weaponLabel(s, p)), color: weaponColor(p.weapon)};
  const time = perksEnabled(s) && p.perks.includes('pilot') ? '∞' : `${Math.ceil(v.ttl)}s`;
  return {text: `${lineText(vehicleName(v.type))} / ${time}`, color: '#6ef1d2'};
}

// The shared objective for rooms without their own: gifts, open doors, the wave, a prize room's timer.
function sharedObjective(s: Sim, p: Player): string {
  const w = s.w, gifts = w.team.gifts.filter(g => !g.taken);
  if (w.phase === 'intermission' && gifts.length) {
    const mine = gifts.some(g => g.owner === p.pid);
    return `${mine ? 'PICK YOUR BONUS' : 'WAITING FOR TEAM'} / ${Math.max(0, Math.ceil(w.team.giftT))}s`;
  }
  const portal = w.circuit.portals?.[0];
  if (portal) return `CLEAR / ${lineText(portal.label)}`;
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
  const own = words(roomHud?.objective);
  const objective = w.phase === 'intermission' || w.circuit.portals?.length ? shared : own || shared;
  const route = w.circuit.route;
  const stage = w.config.kind === 'editor' ? -1 : route.indexOf(id);
  const head = `${stage >= 0 ? `${stage + 1}/${route.length} ` : ''}${lineText(roomShort(entry))}`;
  return objective ? `${head} / ${objective}` : head;
}


// "SECRET · 12/160 KILLS / 0/0 HITS / 31/60s" while this room's secret can still be earned; '' once it is found or
// missed, in a room without one, and where no secret door opens (an editor test, Dev Mode's tour).
export function secretLine(s: Sim): string {
  const w = s.w, id = w.circuit.current, r = peekRecord(w, id);
  if (w.config.kind === 'editor' || w.config.tour || !roomEntry(s, id).secret) return '';
  if (r.secretUnlocked || r.secretVisited || r.secretChecked) return '';
  const status = secretStatus(s, id);
  if (!status.length || status[0]?.id === 'circuit.secret.missed') return '';
  return `SECRET · ${status.map(lineText).join(' / ')}`;
}

function bossModel(hud: RoomHud | null): BossModel | null {
  const b = hud?.boss;
  if (!b || b.max <= 0) return null;
  return {name: lineText(b.name), fill: Math.max(0, Math.min(1, b.hp / b.max)), phase: `PHASE ${b.phase}/${b.phases}`,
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
      return {index, name: lineText(boostName(g.boost)), icon: BOOSTS[g.boost].icon, tier,
        color: GIFT_TIER_COLORS[tier - 1] ?? '#ffffff', value: lineText(giftDetail(g.boost, tier))};
    });
  return {mine, seconds: Math.max(0, Math.ceil(w.team.giftT)), waiting: mine.length === 0};
}

function actionModel(p: Player, hud: RoomHud | null): ActionModel | null {
  if (p.vehicle) return {label: 'EXIT', aria: 'Leave vehicle', exit: true};
  const label = words(hud?.action);
  return label ? {label, aria: `Room action: ${label}`, exit: false} : null;
}

export function hudModel(s: Sim, p: Player): HudModel {
  const w = s.w, roomHud = s.room?.hud?.(s, p) ?? null;
  const weapon = weaponText(s, p), prot = protection(s, p);
  const bonusRows = BOOST_IDS.map(id => [lineText(boostStat(id)), lineText(giftBonusText(id, bonusValue(s, p, id)))] as
    [string, string]);
  const perk = perkButton(s, p);
  return {
    score: money(w.team.score) + (w.team.mult > 1 ? ` ×${w.team.mult}` : ''),
    hp: `${p.hp}/${p.maxHp}`, hpLabel: `${p.hp} of ${p.maxHp} HP`,
    weapon: weapon.text, weaponColor: weapon.color, protection: prot.text, protectionKind: prot.kind,
    bonusSummary: `BONUSES · ${p.bonusCount}`, bonusRows,
    objective: objectiveLine(s, p, roomHud), secret: secretLine(s),
    boss: bossModel(roomHud), bossHint: shout(roomHud?.bossHint), prompt: shout(roomHud?.prompt),
    fields: (roomHud?.fields ?? []).map(([k, v]) => [lineText(k), lineText(v)] as [string, string]),
    action: actionModel(p, roomHud), keys: (s.room?.keys ?? []).map(k => ({bit: k.bit, label: lineText(k.label)})),
    perk: perk && {label: lineText(perk.label), aria: lineText(perk.aria), enabled: perk.enabled},
      gifts: giftModel(s, p), out: p.hp <= 0, gun: canSwitchGun(s, p),
  };
}
