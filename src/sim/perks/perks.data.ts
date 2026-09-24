// The eight starting perks (A-H) and every line the perks say. Names and hints are the legacy text, verbatim.
export const STARTING_PERKS = {
  A: {name: 'Wipe Pocket', hint: 'Start with a stored wipe. Space uses it.'},
  B: {name: 'Two-Gun Act', hint: 'Carry a spare weapon. Space throws and swaps.'},
  C: {name: 'Pull', hint: 'Space collects nearby items. Recharges in 10 seconds.'},
  D: {name: 'Forever Armed', hint: 'Special weapons never expire. Starting perks are disabled in themed rooms.'},
  E: {name: 'Triple Threat', hint: 'Fire up to three distinct specials together, each with half duration. ' +
    'Duplicates refresh; a fourth replaces the oldest. Starting perks are disabled in themed rooms.'},
  F: {name: 'Specialist', hint: 'Collect your equipped special again to upgrade and refresh it. Three levels ' +
    'per weapon. Changing weapons starts at level 1.'},
  G: {name: 'Double Deal', hint: 'Every sponsor gift you collect gives you twice its usual stat benefit.'},
  H: {name: 'Tactical Roll', hint: 'Space / left trigger rolls in your movement direction, or toward your aim. ' +
    'Invulnerable while rolling. Recharges in 3 seconds.'},
} as const;

export const PERK_TEXT = {
  wipeStored: 'WIPE STORED', wipeStoredCaption: 'Wipe stored. Press Space to use it.',
  wipe: 'SCREEN WIPE!', wipeCaption: 'Bingo! Screen cleared.',
  throwSwap: 'THROW + SWAP',
  pull: 'PULL!', pullCount: 'PULL! x', pulledOne: ' item pulled in.', pulledMany: ' items pulled in.',
  pullNothing: 'Nothing in pull range.', pullReady: 'PULL READY', pullReadyCaption: 'Pull is ready.',
  rollReady: 'ROLL READY', rollReadyA11y: 'Tactical roll ready.',
};

// HUD perk status (the perk line) and the touch perk button's label, as in the legacy HUD.
export const PERK_STATUS = {
  off: 'STARTING PERKS OFF', none: 'CHOOSE A PERK', wipe: 'WIPE ', storedEmpty: 'STORED: EMPTY', stored: 'STORED: ',
  pull: 'PULL: ', ready: 'READY', noLimit: 'NO TIME LIMIT', specials: 'SPECIALS ', specialist: 'SPECIALIST / LV ',
  gifts: 'GIFTS ×2', rolling: 'ROLL / INVULNERABLE', roll: 'ROLL: ',
};
export const PERK_BUTTON = {
  off: 'PERKS OFF', A: 'USE WIPE', B: 'THROW + SWAP', C: 'PULL', D: 'INFINITE', E: 'TRIPLE', F: 'SPECIALIST',
  G: 'GIFTS ×2', H: 'ROLL', none: 'PERK',
};
// The touch perk button's accessible label (legacy); the other perks read their hint.
export const PERK_ARIA = {
  off: 'Starting perks are disabled in themed rooms', A: 'Use stored screen wipe',
  B: 'Throw equipped weapon and equip stored weapon', C: 'Instantly pull in items inside the flash range',
  none: 'Starting perk',
};

// Phases in which each action works.
export const ROLL_PHASES = ['combat', 'boss', 'bossIntro', 'bonus', 'bonusEnd', 'secretBonus', 'exit', 'intermission',
  'secretExit', 'victoryExit'];
// Two-Gun Act throws only where thrown guns fly (shots stand still during door travel and in prize rooms, where the
// legacy throw swapped guns but left the thrown one hanging in the air).
export const THROW_PHASES = ['combat', 'boss', 'intro', 'bossIntro', 'intermission', 'exit', 'secretExit',
  'victoryExit', 'jackpot'];
// A wipe fails the room's no-wipe secret only where it can hit something (not while the House rolls in, when it
// is immune and there is nothing else to clear).
export const WIPE_RECORD_PHASES = ['combat', 'boss'];
export const PULL_READY_SECONDS = 2.2;
