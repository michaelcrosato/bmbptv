import { $, canvas } from '../core/dom.js';
import { activeRoom } from '../rooms/registry.js';
import { clearInputs } from '../input/keys.js';
import { coopAction } from '../net/session.js';
import { coop } from '../net/state.js';
import { arcadeHUD } from '../render/room-hud.js';
import { THEMED_ROOMS, roomDef } from '../sim/circuit.js';
import { SECRETS } from '../sim/secrets.js';
import { world } from '../sim/state.js';
// Secret challenges are deterministic and judged once, when the parent room clears.
// Room totals belong to the team; deaths, wipes and continues always fail the attempt.
// Arcade presentation uses simulation time: opening cards freeze combat and all
// personal cooldowns. The host owns their timing and the contestant entrance.
/** A themed room's rules card: its action and three steps (touchSteps replaces steps on touch controls). */
/** @typedef {{ action: string, steps: string[], touchSteps?: string[] }} ArcadeRule */
/** The rules card being shown (world.state.roomBriefing, set by arcadeShowRules). */
/** @typedef {{ id: string, t: number, duration: number, action: string, steps: string[] }} RoomBriefing */
/** @type {Record<string, ArcadeRule>} */
export const ARCADE_RULES = {
  powder: {
    action: 'PLANT A BOMB',
    steps: ['T: plant. Shoot the fuse.', 'Chain blasts open 3 magazines.', 'Bomb the Foreman. Leave an escape route.'],
  },
  haunted: {
    action: 'TETHER A SPIRIT',
    steps: ['Shoot until a spirit glows.', 'T: tether. Aim to swing it.', 'Drag it onto a trap. Capture 9.'],
  },
  paint: {
    action: 'MAKE YOUR MARK',
    steps: [
      'Ink weapons paint teal escape routes.',
      'Hold each painted press for 4 seconds.',
      'T: Squid Roll. Ink beneath the boss.',
    ],
  },
  drift: {
    action: 'THRUST. COAST. BRAKE.',
    steps: [
      'Shoot wreckage to release salvage.',
      'Carry 3. Deliver 12 to the centre.',
      'T: brake and pull salvage closer.',
    ],
  },
  train: {
    action: 'JUMP THE CARRIAGES',
    steps: ['Aim at the next train roof.', 'T: vault onto that carriage.', 'Recover 3 mail bags. Stay on the roofs.'],
  },
  gauntlet: {
    action: 'BREAK THE DUNGEON',
    steps: ['Destroy 4 monster generators.', 'Take 2 keys to the gold gate.', 'T: potion. Save food for healing.'],
  },
  tilt: {
    action: 'CATCH. AIM. LAUNCH.',
    steps: ['T: catch a nearby steel ball.', 'Aim. T: launch the ball.', 'Balls break targets and the open core.'],
  },
  robotron: {
    action: 'SAVE THE HUMANS',
    steps: [
      'Touch humans before robots reach them.',
      'Rescues charge your T: EMP.',
      'Clear 5 waves. Hulks cannot be killed.',
    ],
  },
  halo: {
    action: 'CAPTURE THE RELAYS',
    steps: [
      'Stand at 3 relays to capture them.',
      'T / LB: grenade. X / Y: swap. R / X: reload.',
      'Break shields, then fire. Use cover.',
    ],
    // Shown instead of steps when the player uses touch controls.
    touchSteps: [
      'Stand at 3 relays to capture them.',
      'ROOM ACTION: grenade. Tap your gun to swap.',
      'Break shields, then fire. Use cover.',
    ],
  },
  geometry: {
    action: 'READ THE SHAPES',
    steps: [
      'Shoot snake heads. Flank red shields.',
      'Black holes pull enemies into chains.',
      'Survive 75 seconds, then clear the grid.',
    ],
  },
};
/** @param {string} id */
export function arcadeShowRules(id) {
  // Ordinary circuit rooms and their secrets start without an instruction pause.
  if (!THEMED_ROOMS.has(id) && !THEMED_ROOMS.has(SECRETS[id]?.parent)) return;
  const cfg = roomDef(id);
  let rule = ARCADE_RULES[id];
  if (!rule && cfg.kind === 'secretBonus')
    rule = {
      action: 'BONUS ROOM!',
      steps: ['Collect as many prizes as you can.', 'Watch the bonus timer.', 'When it ends, use the return door.'],
    };
  if (!rule && cfg.kind === 'lounge')
    rule = {
      action: 'TAKE YOUR PRIZES',
      steps: [
        'This room is safe. Take the prizes.',
        'There is no timer. Collect the supplies.',
        'Leave through the marked return door.',
      ],
    };
  if (!rule) return;
  world.state.roomBriefing = { id, t: 0, duration: 4.5, action: rule.action, steps: rule.steps };
  world.state.banner = null;
  clearInputs();
  $('a11yStatus').textContent =
    cfg.name + '. ' + rule.action + '. ' + rule.steps.join(' ') + ". Combat is paused. Enter or Let's go to start.";
}
export function arcadeDismissRules() {
  if (!world.state.roomBriefing) return false;
  if (coop.running && coop.role === 'client') return coopAction('briefing-skip');
  world.state.roomBriefing = null;
  world.state.arcadeInputLock = 0.18;
  activeRoom()?.dismissRules?.();
  clearInputs();
  canvas.focus({ preventScroll: true });
  arcadeHUD();
  return true;
}
