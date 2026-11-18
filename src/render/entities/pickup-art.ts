// Pickups and sponsor gifts (legacy drawPickup 3410, drawInvulnerabilityPickup 1213, drawSponsorGift 3284).
// Items bob and blink in their last three seconds; weapons, shields and wipes sit in framed tiles with a label;
// prizes and money are the icon sprites. A gift is drawn only for the player it was offered to.
import {hasLine, lineText, t, upper} from '../../lang/lang-api.ts';
import {BOOSTS, boostName, giftBonusText, REROLL_PAD, weaponColor, type BoostId, type Pickup, type SponsorGift,
  type WeaponId, type World} from '../../sim/sim-api.ts';
import {ellipse, ellipseRing, line, rect, ring, star, type Ctx} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';

const GOLD = '#ffd766', CYAN = '#6ef1d2', PINK = '#ff678d';
const WEAPONS: readonly string[] = ['blaster', 'minigun', 'flame', 'spread', 'rocket', 'laser', 'rapid'];
const PRIZE_SPARKLE: readonly string[] = ['toaster', 'tv', 'dvd', 'phone', 'dishwasher', 'fridge', 'hotTub', 'mower',
  'couch', 'knives', 'car', 'gift', 'gold'];
export const CARD_TIER_COLORS: readonly string[] = ['#ffffff', '#66e58a', '#69a9ff', '#ffad55', '#ff6666'];

// Items blink off on alternate 1/9 s slices in their last three seconds.
export function pickupHidden(timeLeft: number, t: number): boolean {
  return timeLeft < 3 && Math.floor(t * 9) % 2 === 0;
}

// A pickup tile's label (weapons, the shield, the wipe), in capitals in the player's language.
const LABELLED = [...WEAPONS, 'shield', 'nuke', 'invulnerability'];
export function pickupLabel(type: string): string {
  return upper(LABELLED.includes(type) ? t(`arena.pickup.${type}`) : type);
}

function drawInvulnerability(g: Ctx, x: number, y: number): void {
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * 0.13; ellipse(g, x, y, 25, 25, GOLD); g.globalAlpha = alpha;
  rect(g, x - 17, y - 17, 34, 34, '#17252e');
  g.strokeStyle = GOLD; g.lineWidth = 2; g.strokeRect(x - 16, y - 16, 32, 32);
  star(g, x, y, 11, GOLD);
}

function drawWeaponGlyph(g: Ctx, type: string, color: string): void {
  rect(g, -12, -3, 23, 6, color); rect(g, -7, 2, 5, 8, '#a0bcae'); rect(g, -10, -5, 12, 3, '#d4eac4');
  if (type === 'spread') { rect(g, 6, -7, 5, 3, color); rect(g, 6, 5, 5, 3, color); }
  if (type === 'rocket') { rect(g, 5, -4, 9, 8, '#efae68'); rect(g, 11, -2, 5, 4, '#eddfb7'); }
  if (type === 'laser') { rect(g, -4, -2, 19, 3, '#ebffe9'); rect(g, -7, -4, 5, 8, '#53cedd'); }
  if (type === 'minigun') {
    for (const sy of [-5, -1, 3]) rect(g, 0, sy, 16, 2, '#fff0b0');
    rect(g, -10, -6, 10, 12, '#8f967d'); rect(g, 11, -6, 3, 12, '#d6cfa2');
  }
  if (type === 'flame') {
    rect(g, -11, -8, 8, 15, '#b47047'); rect(g, 5, -4, 7, 8, '#ffbf76'); rect(g, 13, -2, 5, 4, '#ffe6a0');
  }
}

function drawFramedItem(g: Ctx, type: string, x: number, y: number, color: string, sc: Scene): void {
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * 0.14; ellipse(g, x, y, 23, 23, color); g.globalAlpha = alpha;
  rect(g, x - 17, y - 17, 34, 34, '#0a1924'); rect(g, x - 16, y - 16, 32, 2, color);
  rect(g, x - 16, y + 14, 32, 2, color);
  rect(g, x - 16, y - 14, 2, 28, color); rect(g, x + 14, y - 14, 2, 28, color);
  rect(g, x - 13, y - 13, 26, 26, '#1e3441');
  if (WEAPONS.includes(type)) {
    g.save(); g.translate(x, y); g.rotate(-0.42); drawWeaponGlyph(g, type, color); g.restore();
  } else if (type === 'shield') {
    g.strokeStyle = color; g.lineWidth = 3; g.beginPath();
    g.moveTo(x - 9, y - 9); g.lineTo(x + 9, y - 9); g.lineTo(x + 8, y + 3); g.lineTo(x, y + 11); g.lineTo(x - 8, y + 3);
    g.closePath(); g.stroke(); rect(g, x - 1, y - 5, 2, 10, '#c6fce1');
  } else { ring(g, x, y, 9, color, 2); sc.text.draw(g, 'X', x, y - 4, 1, color, 'center', false); }
}

// One item at its bobbing spot (the caller sets up the upright frame). Weapons, shields, wipes and the star get a
// label in the frame's label stack (drawn after every item); it keeps its place while the item blinks, so the
// labels around it hold still.
export function drawPickupItem(g: Ctx, item: Pickup, sc: Scene): void {
  const type = item.type, weapon = WEAPONS.includes(type), invuln = type === 'invulnerability';
  const framed = weapon || type === 'shield' || type === 'nuke';
  const label = invuln || framed ? pickupLabel(type) : '', below = invuln ? 23 : 22;
  const drop = label ? sc.labels.drop(item.x, item.y, below, label) : null;
  if (pickupHidden(item.t, sc.t)) return;
  const bob = Math.round(Math.sin(sc.t * 4 + item.bob) * 3);
  const x = Math.round(item.x), y = Math.round(item.y + bob);
  const color = invuln ? GOLD : weapon ? weaponColor(type as WeaponId) : type === 'shield' || type === 'nuke' ? CYAN :
    type === 'heart' ? PINK : GOLD;
  if (drop !== null) sc.labels.add(item.x, item.y, x, y + below + drop, label, color);
  if (invuln) { drawInvulnerability(g, x, y); return; }
  g.drawImage(sc.sprites.shadow(15, 5, '#0c1c2499'), x - 15, Math.round(item.y) + 6);
  if (framed) { drawFramedItem(g, type, x, y, color, sc); return; }
  const img = sc.sprites.icon(type) ?? sc.sprites.icon('cash');
  if (img) g.drawImage(img, x - img.width, y - img.height, img.width * 2, img.height * 2);
  if (PRIZE_SPARKLE.includes(type) && Math.sin(sc.t * 4 + item.bob) > 0.7) {
    line(g, x + 15, y - 18, x + 15, y - 10, '#fff4b5', 1); line(g, x + 11, y - 14, x + 19, y - 14, '#fff4b5', 1);
  }
}

// A gift card's value: "+1.5S" for gun time, "+10" for luck, "+15%" for the rest.
export function giftCardValue(boost: BoostId, value: number): string { return lineText(giftBonusText(boost, value)); }

function drawGiftBox(g: Ctx, x: number, y: number, color: string, icon: string, sc: Scene): void {
  rect(g, x - 21, y - 21, 42, 42, '#07141ef0'); rect(g, x - 19, y - 19, 38, 38, color);
  rect(g, x - 17, y - 17, 34, 34, '#263d3b');
  rect(g, x - 16, y - 16, 32, 4, `${color}bb`); rect(g, x - 16, y + 12, 32, 4, '#111f28');
  rect(g, x - 22, y - 9, 44, 5, color); rect(g, x - 3, y - 20, 6, 39, color);
  rect(g, x - 11, y - 26, 9, 6, color); rect(g, x + 2, y - 26, 9, 6, color);
  rect(g, x - 12, y - 11, 24, 22, '#142b31');
  sc.text.draw(g, icon, x, y - 7, icon.length > 1 ? 1 : 2, color, 'center');
}

// The caption under a gift stays readable when the camera is zoomed out; the sponsor presenting it is new.
function drawGiftCard(g: Ctx, gift: SponsorGift, x: number, y: number, color: string, sc: Scene): void {
  const boost = BOOSTS[gift.boost], font = Math.max(1, 1.5 / sc.scale), row = Math.max(13, 15 / sc.scale);
  const half = Math.max(72, 34 * font), value = boost.tiers[gift.tier - 1] ?? 0;
  const lines = gift.sponsor ? 4 : 3;
  rect(g, x - half, y + 29, half * 2, lines * row - row + 7 * font + 8, '#0c1924e6');
  sc.text.draw(g, t('gift.card.tier', {tier: gift.tier}), x, y + 33, font, color, 'center');
  sc.text.draw(g, lineText(boostName(gift.boost)), x, y + 33 + row, font, color, 'center');
  sc.text.draw(g, giftCardValue(gift.boost, value), x, y + 33 + row * 2, font, color, 'center');
  const sponsor = hasLine(`gift.sponsor.${gift.sponsor}`) ? t(`gift.sponsor.${gift.sponsor}`) : '';
  if (sponsor) sc.text.draw(g, sponsor, x, y + 33 + row * 3, font, '#8fb3b0', 'center');
}

export function drawGift(g: Ctx, gift: SponsorGift, sc: Scene): void {
  const color = CARD_TIER_COLORS[gift.tier - 1] ?? CARD_TIER_COLORS[0] as string, bob = gift.id * 1.7;
  const x = Math.round(gift.x), y = Math.round(gift.y + Math.sin(sc.t * 3 + bob) * 5 - 10), alpha = g.globalAlpha;
  g.drawImage(sc.sprites.shadow(25, 7, '#07151ca3'), x - 25, Math.round(gift.y) + 14);
  g.globalAlpha = alpha * 0.12; g.fillStyle = color;
  g.beginPath(); g.moveTo(x - 25, y + 21); g.lineTo(x - 13, y - 63); g.lineTo(x + 13, y - 63); g.lineTo(x + 25, y + 21);
  g.fill();
  g.globalAlpha = alpha;
  ring(g, x, gift.y + 17, 25, `${color}66`, 1);
  drawGiftBox(g, x, y, color, BOOSTS[gift.boost].icon, sc);
  for (const side of [-1, 1]) rect(g, x + side * 29, y - 6 + Math.sin(sc.t * 3 + side) * 12, 2, 2, color);
  drawGiftCard(g, gift, x, y, color, sc);
}

// Same-screen co-op: every player's three gifts float at the same three spots, so a spot shows one box and a row per
// player still choosing, in their seat colour: what walking into that spot gives them.
export function drawSharedGifts(g: Ctx, gifts: readonly SponsorGift[], sc: Scene): SponsorGift | null {
  const spots = new Map<string, SponsorGift[]>();
  for (const gift of gifts) {
    if (gift.taken) continue;
    const key = `${Math.round(gift.x)},${Math.round(gift.y)}`, list = spots.get(key);
    if (list) list.push(gift); else spots.set(key, [gift]);
  }
  const font = Math.max(1, 1.5 / sc.scale), row = Math.max(13, 15 / sc.scale), half = Math.max(80, 38 * font);
  for (const list of spots.values()) {
    const gift = list[0] as SponsorGift, x = Math.round(gift.x);
    const y = Math.round(gift.y + Math.sin(sc.t * 3 + gift.x) * 5 - 10);
    sc.up(g, gift.x, gift.y);
    g.drawImage(sc.sprites.shadow(25, 7, '#07151ca3'), x - 25, Math.round(gift.y) + 14);
    drawGiftBox(g, x, y, GOLD, '$', sc);
    rect(g, x - half, y + 29, half * 2, list.length * row + 6, '#0c1924e6');
    list.sort((a, b) => a.owner - b.owner).forEach((mine, i) => {
      const boost = BOOSTS[mine.boost], value = giftCardValue(mine.boost, boost.tiers[mine.tier - 1] ?? 0);
      const label = `P${mine.owner + 1} ${lineText(boostName(mine.boost))} ${value}`;
      sc.text.draw(g, label, x, y + 33 + row * i, font, sc.seatColor(mine.owner), 'center');
    });
    sc.down(g);
  }
  return [...spots.values()][0]?.[0] ?? null;
}

// While the team picks, the gift chosen automatically when time runs out says so, with the seconds left.
export function drawGiftCountdown(g: Ctx, gift: SponsorGift, seconds: number, sc: Scene): void {
  const x = Math.round(gift.x), y = Math.round(gift.y) - 88;
  sc.text.draw(g, upper(t('arena.gift_auto', {seconds: Math.max(0, Math.ceil(seconds))})), x, y, 1,
    seconds < 3.5 ? PINK : '#b6ffdb', 'center');
}

// RRRR: the re-roll pad near the bottom-right corner while gifts are on offer, with this player's re-rolls left
// (dim when they have none).
export function drawRerollPad(g: Ctx, w: World, sc: Scene): void {
  const x = REROLL_PAD.x, y = REROLL_PAD.y, r = REROLL_PAD.r, left = w.players[sc.localPid]?.rerolls ?? 0;
  const alpha = g.globalAlpha, color = left > 0 ? '#ffd766' : '#8a8f9c';
  g.globalAlpha = alpha * (left > 0 ? 0.28 : 0.14); ellipse(g, x, y, r, r * 0.55, color);
  g.globalAlpha = alpha;
  ellipseRing(g, x, y, r, r * 0.55, color, 2);
  const turn = sc.effects ? sc.t * 2.4 : 0;
  for (let i = 0; i < 3; i++) {
    const a = turn + i * Math.PI * 2 / 3;
    rect(g, x + Math.cos(a) * (r - 6) - 2, y + Math.sin(a) * (r - 6) * 0.55 - 2, 4, 4, color);
  }
  sc.text.draw(g, upper(t('arena.reroll')), x, y - 34, 1, color, 'center');
  const count = left > 0 ? upper(t('arena.reroll_left', {count: left})) : upper(t('arena.reroll_none'));
  sc.text.draw(g, count, x, y - 6, 1, color, 'center');
}
