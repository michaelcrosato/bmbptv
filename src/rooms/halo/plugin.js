import { $ } from '../../core/dom.js';
import { H_GUNS } from './data.js';
import { hGunLevel, hInfiniteAmmo, hSafe, hState } from './halo-1.js';
import { hGun } from './halo-2.js';
import { hAction } from './halo-3.js';
import { world } from '../../game/018-state.js';
import { currentPerk } from '../../game/040-weapons-perks.js';
import { hudText } from '../../game/230-render-hud.js';
import { dv } from '../../game/415-dev-tools-b.js';
// RINGFALL (the Halo homage): what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
export const haloRoom = {
  id: 'halo',
  action: (hold) => hAction(hold ? 'melee' : 'grenade'),
  actionButton: () => ({
    label: world.p.hGrenadeKind ? 'PLASMA' : 'FRAG',
    aria: 'Tap to throw a grenade. Hold to strike.',
  }),
  actionCount: () => world.p.hGrenades?.[world.p.hGrenadeKind ?? 0],
  // The HUD weapon line shows the Ringfall guns (and swaps them when tapped).
  weaponLabel: (el) => hWeaponLabelHUD(el),
  weaponTap: () => hAction('swap'),
  weaponHold: () => hAction('type'),
  holdAction: true,
  // Undefined (not '') lets the shared objective line speak between stages.
  objective() {
    const h = hState();
    if (!h) return '';
    if (h.stage === 'relays') return 'RELAYS ' + h.relays.filter((q) => q.captured).length + '/3';
    if (h.stage === 'hunters') return 'HUNTERS ' + world.enemies.filter((e) => !e.dead && e.type === 'hHunter').length;
    if (h.stage === 'zealot') return 'SILENT JUDGMENT';
    if (h.stage === 'extract') return 'HOLD / ' + Math.ceil(Math.max(0, dv('halo.evacSeconds') - h.extraction)) + 's';
    return undefined;
  },
  idleBossHint: () => (hState()?.stage === 'hunters' ? 'FLANK HUNTERS / SHOOT THEIR BACKS' : ''),
  bossPhasePause: () => hState()?.ready > 0,
  healthBar: (q) => ({ hp: q.hHP, max: dv('halo.health'), shield: q.hShield, shieldMax: dv('halo.shield') }),
  markers(targets) {
    const h = hState();
    for (const r of h?.relays || []) if (!r.captured) targets.push({ x: r.x, y: r.y, label: r.name, priority: 2 });
    if (h?.stage === 'extract') targets.push({ x: 480, y: 300, label: 'EVAC', priority: 1 });
  },
  giftRow: 365,
  giftSpot: (gift) => Object.assign(gift, hSafe(gift.x, gift.y, 23)),
};

// The weapon line in the HUD: every carried gun with its state (perk E), or the current one with its level (perk F).
export function hWeaponLabelHUD(gunLabel) {
  if (!world.p.hGuns) return false;
  const gun = hGun(world.p),
    w = H_GUNS[gun.id];
  const gunStatus = (g) =>
      g.reload > 0
        ? 'RELOAD'
        : g.lock > 0
          ? 'COOLING'
          : g.charge > 0
            ? 'CHARGING'
            : hInfiniteAmmo(world.p)
              ? '∞'
              : String(g.ammo),
    status = gunStatus(gun);
  const short = {
    assault: 'ASSAULT',
    battle: 'BURST',
    magnum: 'MAGNUM',
    plasmaPistol: 'PLASMA P',
    plasmaRifle: 'PLASMA R',
    needler: 'NEEDLER',
    shotgun: 'SHOTGUN',
    sniper: 'SNIPER',
    rocket: 'ROCKETS',
    sword: 'SWORD',
  };
  hudText(
    gunLabel,
    currentPerk(world.p) === 'E'
      ? world.p.hGuns.map((g) => short[g.id] + ' ' + gunStatus(g)).join(' + ')
      : w.short + (currentPerk(world.p) === 'F' ? ' LV ' + hGunLevel(gun, world.p) : '') + ' / ' + status,
  );
  gunLabel.style.color = w.color;
  gunLabel.setAttribute('role', 'button');
  gunLabel.tabIndex = 0;
  gunLabel.setAttribute(
    'aria-label',
    (currentPerk(world.p) === 'E'
      ? world.p.hGuns.map((g) => H_GUNS[g.id].name + '. ' + gunStatus(g)).join('. ') + '. All guns fire together'
      : w.name + (currentPerk(world.p) === 'F' ? ' level ' + hGunLevel(gun, world.p) : '') + '. ' + status) +
      '. Tap to swap. Hold to change grenade type.',
  );
  $('compactLives').setAttribute(
    'aria-label',
    world.p.lives + ' lives. ' + Math.ceil(world.p.hHP) + ' health. ' + Math.ceil(world.p.hShield) + ' shield.',
  );
  return true;
}
