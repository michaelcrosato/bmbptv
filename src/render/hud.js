import { C } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { escapeHTML, money, timeString } from '../core/math.js';
import { settings } from '../core/storage.js';
import { activeRoom, roomPlugins } from '../rooms/registry.js';
import { BOOSTS } from '../content/boosts.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { STARTING_PERKS, WEAPONS } from '../content/weapons.js';
import { roomEditorHUD } from '../editor/room-editor.js';
import { coopUpdateTeam } from '../net/session.js';
import { coop } from '../net/state.js';
import { arcadeActionHUD, arcadeHUD, gHUD, hHUD, rHUD, syncBossHint, tHUD } from './room-hud.js';
import { bonusText } from '../sim/gifts.js';
import { bonusValue, canUsePerkAction, currentPerk, startingPerksEnabled, wipeCapacity } from '../sim/perks.js';
import { world } from '../sim/state.js';
import { canClaimLife, coopLife, coopLifeDonor, coopLifeWait, coopLocal } from '../sim/team.js';
import { BASE_WEAPON_SECONDS, specialWeaponLabel, specialistLevel, weaponDisplayName } from '../sim/weapons.js';
import { pres } from '../ui/state.js';
export function bonusRows(q = world.p) {
  return Object.keys(BOOSTS)
    .map(
      (k) =>
        '<div class="boost-row"><span>' +
        BOOSTS[k].stat +
        '</span><strong>' +
        bonusText(k, bonusValue(k, q)) +
        '</strong></div>',
    )
    .join('');
}
export function refreshBonusHUD() {
  const q = coop.running ? coopLocal() : world.p;
  hudText('hudBonusSummary', 'BONUSES · ' + (q.bonusCount || 0));
  hudHTML('hudBonusTotals', bonusRows(q));
}
export function refreshBoostPanel() {
  $('runBoosts').innerHTML =
    '<h3>' +
    escapeHTML(
      startingPerksEnabled()
        ? STARTING_PERKS[/** @type {string} */ (world.p.perk)]?.name || 'LOADOUT'
        : 'STARTING PERKS DISABLED',
    ) +
    '</h3>' +
    (!startingPerksEnabled() ? '<p>Themed room: use its room action. Earned sponsor stats stay active.</p>' : '') +
    '<p>' +
    escapeHTML(activeRoom()?.loadoutText?.(world.p) ?? specialWeaponLabel(world.p)) +
    '</p><h3>YOUR BONUSES · ' +
    (world.p.bonusCount || 0) +
    (currentPerk(world.p) === 'G' ? ' · NEXT GIFT ×2' : '') +
    '</h3>' +
    bonusRows(world.p) +
    '<p>Bonuses stay through lives and continues. A new run resets them.</p>' +
    (world.p.vehicle
      ? '<p>' +
        VEHICLE_STATS[world.p.vehicle.type].label +
        ' · ' +
        world.p.vehicle.hp +
        ' armor hit left · ' +
        Math.ceil(world.p.vehicle.ttl) +
        ' seconds. E or B to leave.</p>'
      : '');
}
// Keep unchanged HUD values from replacing text nodes on every refresh.
export const hudMarkupCache = new WeakMap();
/**
 * @param {string | HTMLElement} target An element or its id.
 * @param {string | number} text
 */
export function hudText(target, text) {
  const el = typeof target === 'string' ? $(target) : target,
    value = String(text);
  if (el.textContent !== value) {
    el.textContent = value;
    hudMarkupCache.delete(el);
  }
}
/**
 * @param {string} id
 * @param {string} html
 */
export function hudHTML(id, html) {
  const el = $(id);
  if (hudMarkupCache.get(el) !== html) {
    el.innerHTML = html;
    hudMarkupCache.set(el, html);
  }
}
/**
 * @param {string | HTMLElement} target An element or its id.
 * @param {boolean} hidden
 */
export function hudHidden(target, hidden) {
  const el = typeof target === 'string' ? $(target) : target;
  if (el.hidden !== hidden) el.hidden = hidden;
}
export function updateHUDLocal(force = false) {
  refreshBonusHUD();
  arcadeHUD();
  hHUD();
  rHUD();
  tHUD();
  gHUD();
  document.body.classList.toggle('theme-perks-off', !startingPerksEnabled());
  document.body.dataset.mode = world.state.mode;
  document.body.classList.toggle('show-touch-hint', pres.clock < pres.touchHintUntil && world.state.mode === 'play');
  hudText('compactScore', money(world.state.score) + (world.state.mult > 1 ? ' ×' + world.state.mult : ''));
  const protection = $('compactProtection'),
    power = world.p.invulnerabilityT || 0,
    entry = world.p.vehicle?.entryInvulnT || 0;
  hudHidden(protection, world.p.lives <= 0 || world.p.deadT > 0 || Math.max(power, entry) <= 0);
  protection.dataset.kind = power > 0 ? 'pickup' : 'vehicle';
  hudText(
    protection,
    (power > 0 ? 'INVULNERABLE' : 'VEHICLE SAFE') +
      ' / ' +
      (Math.ceil((power > 0 ? power : entry) * 10 - 1e-6) / 10).toFixed(1) +
      's',
  );
  hudText('compactLives', world.p.lives);
  $('compactLives').setAttribute('aria-label', world.p.lives + ' lives');
  const storedText =
    currentPerk(world.p) === 'B' && world.p.storedWeapon ? ' / STORED ' + weaponDisplayName(world.p.storedWeapon) : '';
  if (!activeRoom()?.ownsWeaponLine?.() || world.p.vehicle)
    hudText(
      'compactWeapon',
      world.p.vehicle
        ? VEHICLE_STATS[world.p.vehicle.type].label + ' / ' + Math.ceil(world.p.vehicle.ttl) + 's'
        : specialWeaponLabel(world.p) + storedText,
    );
  $('exitVehicle').hidden = !world.p.vehicle;
  $('compactWeapon').style.color = world.p.vehicle ? C.cyan : WEAPONS[world.p.weapon].color;
  $('touchPulse').disabled = !canUsePerkAction(world.p);
  $('touchPulse').setAttribute(
    'aria-label',
    !startingPerksEnabled()
      ? 'Starting perks are disabled in themed rooms'
      : currentPerk(world.p) === 'A'
        ? 'Use stored screen wipe'
        : currentPerk(world.p) === 'B'
          ? 'Throw equipped weapon and equip stored weapon'
          : currentPerk(world.p) === 'C'
            ? 'Instantly pull in items inside the flash range'
            : STARTING_PERKS[/** @type {string} */ (world.p.perk)]?.hint || 'Perk action',
  );
  const demo = world.state.mode === 'title' || (world.state.mode === 'help' && pres.howReturn === 'title'),
    score = demo ? 0 : world.state.score,
    lives = demo ? 3 : world.p.lives;
  if (force || pres.previousLives !== lives) {
    pres.previousLives = lives;
    $('lives').innerHTML =
      Array.from(
        { length: Math.min(5, Math.max(3, lives)) },
        (_, i) => '<span class="life' + (i >= lives ? ' spent' : '') + '" aria-hidden="true"></span>',
      ).join('') + (lives > 5 ? '<span class="life-extra">+' + (lives - 5) + '</span>' : '');
    hudText('lifeLabel', lives + ' ' + (lives === 1 ? 'LIFE' : 'LIVES'));
  }
  hudText(
    'score',
    '$' +
      String(score)
        .padStart(6, '0')
        .replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  );
  hudText('multiLabel', !demo && world.state.mult > 1 ? '×' + world.state.mult + ' CASH' : '');
  const w = demo ? WEAPONS.blaster : WEAPONS[world.p.weapon];
  if (!activeRoom()?.ownsWeaponHUD?.()) {
    hudText('weapon', w.name);
    $('weapon').style.color = w.color;
  }
  hudText(
    'ammo',
    !demo && world.p.weapon !== 'blaster' && currentPerk(world.p) !== 'D' ? Math.ceil(world.p.weaponT) + 's' : '∞',
  );
  $('ammo').style.color = w.color;
  $('weaponMeter').style.width =
    (demo || world.p.weapon === 'blaster' || currentPerk(world.p) === 'D'
      ? 100
      : (Math.max(0, world.p.weaponT) / (world.p.weaponMax || BASE_WEAPON_SECONDS)) * 100) + '%';
  $('weaponMeter').style.background = w.color;
  const perkStatus = !startingPerksEnabled()
    ? 'STARTING PERKS OFF'
    : currentPerk(world.p) === 'A'
      ? 'WIPE ' + world.p.nukes + '/' + wipeCapacity(world.p)
      : currentPerk(world.p) === 'B'
        ? world.p.storedWeapon
          ? 'STORED: ' + weaponDisplayName(world.p.storedWeapon)
          : 'STORED: EMPTY'
        : currentPerk(world.p) === 'C'
          ? world.p.pullCD > 0
            ? 'PULL: ' + world.p.pullCD.toFixed(1) + 's'
            : 'PULL: READY'
          : currentPerk(world.p) === 'D'
            ? 'NO TIME LIMIT'
            : currentPerk(world.p) === 'E'
              ? 'SPECIALS ' + (world.p.weaponSlots?.length || 0) + '/3'
              : currentPerk(world.p) === 'F'
                ? 'SPECIALIST / LV ' + specialistLevel(world.p)
                : currentPerk(world.p) === 'G'
                  ? 'GIFTS ×2'
                  : currentPerk(world.p) === 'H'
                    ? world.p.rollT > 0
                      ? 'ROLL / INVULNERABLE'
                      : world.p.rollCD > 0
                        ? 'ROLL: ' + world.p.rollCD.toFixed(1) + 's'
                        : 'ROLL: READY'
                    : 'CHOOSE A PERK';
  hudText('bombsLabel', perkStatus);
  hudText(
    'touchPulse',
    !startingPerksEnabled()
      ? 'PERKS OFF'
      : currentPerk(world.p) === 'A'
        ? 'USE WIPE'
        : currentPerk(world.p) === 'B'
          ? 'THROW + SWAP'
          : currentPerk(world.p) === 'C'
            ? world.p.pullCD > 0
              ? Math.ceil(world.p.pullCD) + 's'
              : 'PULL'
            : currentPerk(world.p) === 'D'
              ? 'INFINITE'
              : currentPerk(world.p) === 'E'
                ? 'TRIPLE'
                : currentPerk(world.p) === 'F'
                  ? 'SPECIALIST'
                  : currentPerk(world.p) === 'G'
                    ? 'GIFTS ×2'
                    : currentPerk(world.p) === 'H'
                      ? world.p.rollCD > 0
                        ? world.p.rollCD.toFixed(1) + 's'
                        : 'ROLL'
                      : 'PERK',
  );
  if (world.room === 'vault') {
    hudText('roundLabel', 'BONUS');
    hudText('round', Math.ceil(world.state.bonusT) + 's');
  } else if (world.room === 'boss') {
    hudText('roundLabel', 'GRAND PRIZE');
    hudText('round', 'FINAL');
  } else {
    hudText('roundLabel', 'ROUND');
    hudHTML('round', '0' + (world.state.round + 1) + '<span style="font-size:11px;color:#77909b"> / MAP</span>');
  }
  $('routePit').className = 'route-segment ' + (world.room === 'pit' || world.room === 'zombie' ? 'active' : 'done');
  $('routeVault').className =
    'route-segment ' + (world.room === 'vault' ? 'active' : world.room === 'boss' ? 'done' : '');
  $('routeBoss').className = 'route-segment ' + (world.room === 'boss' ? (world.state.win ? 'done' : 'active') : '');
  hudText('timer', timeString(demo ? 0 : world.state.t));
  hudText('titleBest', money(settings.best));
  hudText(
    'airLabel',
    world.state.mode === 'pause' || world.state.mode === 'help'
      ? 'PAUSED'
      : world.state.mode === 'end'
        ? 'OFF AIR'
        : 'ON AIR',
  );
  let caption = world.state.caption;
  if (world.state.captionT <= 0) {
    caption =
      world.state.phase === 'bonus'
        ? 'Grab the cash. Your time is running out.'
        : world.state.phase === 'boss'
          ? 'Watch the red marks. Grab the guns. Beat the House.'
          : world.state.phase === 'exit'
            ? 'The green door leads to the vault.'
            : world.state.phase === 'combat'
              ? 'Keep moving. Collect prizes. Do not get cornered.'
              : world.state.mode === 'title'
                ? 'The cameras are rolling. Make it worth watching.'
                : world.state.win
                  ? 'All prizes are fictional. The glory is real.'
                  : 'Stay tuned. The next prize could be yours.';
  }
  hudText('caption', caption);
  $('pauseBtn').disabled = !['play', 'pause'].includes(world.state.mode);
  activeRoom()?.hud?.();
}
// Every HUD refresh: the base HUD, co-op team strip, the arcade action button, the rooms' own pieces (the Gauntlet class picker),
// the boss hint, and (once roomEditorSetup has run) the room editor bar.
export function updateHUD(force = false) {
  updateHUDLocal(force);
  coopUpdateTeam();
  arcadeActionHUD();
  for (const r of roomPlugins()) r.hudRefresh?.();
  syncBossHint();
  if (pres.roomEditorOverlayEl) roomEditorHUD();
}
export function coopReviveHUD() {
  const q = coopLocal(),
    visible = coop.running && world.state.mode === 'play' && q.connected && (coopLife(q) <= 0 || q.deadT > 0);
  hudHidden('coopRevive', !visible);
  if (!visible) return;
  const returning = coopLife(q) > 0,
    wait = coopLifeWait(q),
    donor = coopLifeDonor(q),
    button = $('coopClaimLife');
  hudText(
    'coopReviveTitle',
    returning ? 'RETURNING IN ' + Math.max(0.1, Math.ceil(q.deadT * 10) / 10).toFixed(1) + 's' : 'OUT OF LIVES',
  );
  hudText(
    'coopReviveInfo',
    returning
      ? 'You get 6 seconds of protection when you return.'
      : 'You revive when the team enters the next room or reaches ' +
          money(world.state.extraAt) +
          ' for an extra life.',
  );
  hudText(
    'coopReviveTimer',
    returning
      ? ''
      : wait > 1e-7
        ? 'Spare-life claim unlocks in ' + Math.ceil(wait) + 's of play. A teammate must have 2 or more lives.'
        : donor
          ? 'P' + (donor.pid + 1) + ' has ' + coopLife(donor) + ' lives. Claim one; they always keep at least one.'
          : 'Waiting for a living teammate with 2 or more lives.',
  );
  button.hidden = returning;
  button.disabled = !canClaimLife(q);
  hudText(
    'coopClaimLife',
    donor && wait <= 1e-7 ? 'CLAIM P' + (donor.pid + 1) + "'S SPARE LIFE · SPACE" : 'CLAIM A SPARE LIFE · SPACE',
  );
}
