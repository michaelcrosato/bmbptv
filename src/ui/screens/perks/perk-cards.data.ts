// The starting-perk cards: a kicker and a one-line description per perk (names come from the simulation).

export const PERK_CARDS: Readonly<Record<string, {kicker: string; text: string}>> = {
  A: {kicker: 'CLEAR THREATS', text: 'Store one screen wipe. Use your perk to clear threats.'},
  B: {kicker: 'KEEP A RESERVE', text: 'Carry two special guns. Use your perk to throw and swap.'},
  C: {kicker: 'GATHER SUPPLIES', text: 'Use your perk to pull nearby items. Recharges in 10 seconds.'},
  D: {kicker: 'KEEP YOUR SPECIAL', text: 'Special weapons never expire. Pickups replace your equipped gun.'},
  E: {kicker: 'FIRE THREE TOGETHER', text: 'Fire 3 different specials together for half as long. Duplicates ' +
    'refresh; a fourth replaces the oldest.'},
  F: {kicker: 'BUILD YOUR FAVORITE', text: 'Collect your equipped special again to upgrade and refresh it. Three ' +
    'levels per weapon. New weapons start at level 1.'},
  G: {kicker: 'GROW EVERY BONUS', text: 'Double your benefit from every sponsor gift you collect.'},
  H: {kicker: 'DODGE THE DANGER', text: 'Your perk rolls you in your movement direction, or toward your aim while ' +
    'standing still. You are invulnerable throughout the roll. Recharges in 3 seconds.'},
};

export const PERK_SCREEN = {
  eyebrow: 'PLAYTEST CIRCUIT / 9 LEVELS / STARTING PERK',
  title: 'CHOOSE A STARTING PERK',
  hint: 'Choose with a click, tap, A–H or the pad. Wipe Pocket is the default.',
  themed: 'Themed rooms switch starting perks off; earned sponsor stats stay.',
  seconds: 10,
};
