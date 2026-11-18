// How the controller feels (plan 5.4, 5.5): rumble pulses for game moments, the DualSense's light bar colours and its
// adaptive triggers per gun. Short, distinct pulses (catalogue.md, *Haptics*); 52in1 scales them by the player's own
// vibration setting, and the game's Vibration strength scales them first.
import type {TriggerEffect} from '../../aihub/aihub-api.ts';
import type {WeaponId} from '../../sim/sim-api.ts';

// [strong (the heavy motor), weak (the high buzz), milliseconds]
export type Pulse = readonly [number, number, number];

export const PULSES = {
  hit: [0.55, 0.35, 110],        // a hit taken
  down: [1, 0.7, 420],           // going down
  gun: [0, 0.3, 60],             // a gun picked up or switched
  bingo: [0.9, 1, 320],          // a Bingo wipes the floor
  phase: [0.85, 0.45, 300],      // The House changes phase
  win: [0.45, 0.85, 520],        // the show is won
  blast: [0.75, 0.25, 150],      // an explosion right beside the player; farther ones are weaker and shorter
} as const satisfies Record<string, Pulse>;

export const BLAST_REACH = 380;  // arena units: explosions farther than this are not felt

// The light bar: health from green to amber, red pulsing on the last HP, gold while protected, a siren in The House.
export const LIGHT = {
  healthy: [61, 220, 132], hurt: [255, 176, 0],
  lastHp: ['#ff2020', '#5a0000'], down: '#3a0000', star: '#ffd766',
  siren: ['#ff1030', '#2050ff'],
  pulseHz: 2, sirenHz: 1.5,
} as const;

// R2's feel per gun: a handgun's light break, a shotgun's heavy one, a rifle's crisp one; the fast guns buzz at their
// rate of fire; the flamethrower pushes back like a valve.
export const GUN_TRIGGER: Readonly<Record<WeaponId, TriggerEffect>> = {
  blaster: {kind: 'weapon', from: 0.3, to: 0.5, strength: 0.35},
  shotgun: {kind: 'weapon', from: 0.25, to: 0.62, strength: 0.95},
  rifle: {kind: 'weapon', from: 0.32, to: 0.52, strength: 0.7},
  smg: {kind: 'vibrate', from: 0.2, strength: 0.35, frequency: 16},
  minigun: {kind: 'vibrate', from: 0.12, strength: 0.6, frequency: 24},
  flame: {kind: 'resist', from: 0.15, strength: 0.45},
  spread: {kind: 'weapon', from: 0.3, to: 0.55, strength: 0.6},
  rocket: {kind: 'weapon', from: 0.35, to: 0.72, strength: 1},
  laser: {kind: 'vibrate', from: 0.2, strength: 0.25, frequency: 13},
  rapid: {kind: 'vibrate', from: 0.2, strength: 0.4, frequency: 19},
};

// At the wheel R2 is the throttle: a pedal's steady push.
export const VEHICLE_TRIGGER: TriggerEffect = {kind: 'resist', from: 0.1, strength: 0.5};

// L2 (the perk) clicks like a switch while the perk is ready.
export const PERK_TRIGGER: TriggerEffect = {kind: 'weapon', from: 0.2, to: 0.4, strength: 0.5};

export const SWIPE = {distance: 0.3};  // of the touchpad's width, in one touch: a left or right swipe
