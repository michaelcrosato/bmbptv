// The words of How to play and the Settings key table. Every binding is listed, including the gamepad ones the old
// help left out, and all eight starting perks. Checked against the rebuilt rules, not copied blind.

// Settings → Controls.
export const KEY_TABLE: readonly (readonly [string, string])[] = [
  ['MOVE', 'W A S D · Left stick'],
  ['AIM + FIRE', 'Arrow keys · I J K L · Right stick\nOr aim with the mouse and hold the left button. Right trigger fires.'],
  ['PERK', 'Space · Left trigger or a bumper · ordinary rooms only'],
  ['ROOM ACTION', 'T · Gamepad Y · the touch room button'],
  ['VEHICLE / GUN', 'E · Gamepad B · the touch EXIT button leaves a vehicle; on foot, the GUN button switches guns'],
  ['PAUSE', 'Escape or P · Gamepad Start'],
  ['MAP', 'Q · Gamepad Select'],
  ['CAMERA', 'Z changes between the full arena and close view.'],
  ['SOUND', 'M mutes or unmutes. F toggles full screen.'],
];

// How to play → Controls.
export const HELP_CONTROLS: readonly (readonly [string, string])[] = [
  ['MOVE', 'W A S D · Left stick'],
  ['AIM + FIRE', 'Arrow keys · I J K L · Right stick\nOr aim with the mouse and hold left click. Right trigger fires.'],
  ['TOUCH', 'Drag on the left to move and fire automatically.\nDrag on the right to aim and fire.\n' +
    'Change automatic fire in Settings → Controls.'],
  ['ROOM ACTION', 'T · Gamepad Y · the room button on touch screens. Themed rooms name it: BOMB, EMP, MAGNET, POTION…'],
  ['LEAVE / SWITCH', 'E · Gamepad B · the touch EXIT button leaves a vehicle. On foot, E, B or the GUN button ' +
    'switches to your next own gun (the Veteran carries four).'],
  ['PAUSE', 'Escape / P · Gamepad Start · the pause button at the top right'],
  ['MAP', 'Q · Gamepad Select · the pause menu\nInspect room rules, exits and secret clues. Travel through doors during play.'],
  ['CAMERA', 'Z changes between the full arena and close view. In portrait, the full arena turns to fit the tall ' +
    'screen; up stays up. Each screen direction keeps its choice.'],
  ['SOUND', 'M mutes or unmutes at any time. F toggles full screen.'],
  ['MENUS', 'Arrow keys or the D-pad move between buttons. Enter or A chooses. Escape or B goes back. Bumpers change tabs.'],
];

// How to play → Controls: the perks a contestant can equip (A, B, C and H use Space / left trigger).
export const HELP_PERKS: readonly (readonly [string, string])[] = [
  ['A · Wipe Pocket', 'Start with one stored screen wipe. Your perk uses it to clear threats.'],
  ['B · Two-Gun Act', 'Carry a spare special gun. Your perk throws the equipped gun and swaps to the stored one.'],
  ['C · Pull', 'Your perk pulls in nearby items at once. Recharges in 10 seconds.'],
  ['D · Forever Armed', 'Special weapons never run out. A new pickup replaces your gun.'],
  ['E · Triple Threat', 'Fire up to three different specials together, each for half as long.'],
  ['F · Specialist', 'Collect your equipped special again to upgrade and refresh it, up to level 3.'],
  ['G · Double Deal', 'Every sponsor gift you collect gives twice its usual benefit.'],
  ['H · Tactical Roll', 'Your perk rolls you in your movement direction, or toward your aim. You cannot be hurt ' +
    'while rolling. Recharges in 3 seconds.'],
];

export const HELP_GOAL = 'One route of nine levels ends at the House. Clear a room, take one sponsor gift, then use ' +
  'a door. Meet a room\'s secret requirement to open its purple door. Q opens the map. Z changes the view.';

// How to play → Game rules.
export const HELP_RULES: readonly (readonly [string, string])[] = [
  ['CONTESTANTS', 'Start Show asks which of your three contestants plays (or the Veteran, for testing). Every show ' +
    'banks its winnings as Prize Money, which buys upgrades, perk slots, perks and Challenge Cards in the hub. Both ' +
    'sides of a stat pair at level 3 open its slider: lean it toward the stat you want more of. A win opens a Prize ' +
    'Box with a free unlock (two for an S-rank show).'],
  ['CHALLENGE CARDS', 'Pick a card in the hub before a show. Each makes the show harder or easier for the whole ' +
    'team, and most change your Prize Bonus.'],
  ['RE-ROLL (RRRR)', 'While sponsor gifts are on offer, walk onto the RE-ROLL pad at the bottom right for three new ' +
    'gifts. Your RRRR stat says how many re-rolls you get each show.'],
  ['THEMED ROUTE', 'Solo, the Money Pit also opens its south door: every themed room in a random order, an ' +
    'ordinary level every third room, and the House at the end. The north door keeps the nine levels.'],
  ['THEMED ROOMS', 'Perks are switched off in themed rooms. Earned sponsor stats stay active. You keep the guns and ' +
    'vehicle a room allows; others give way to its own gun, and a vehicle waits outside for the next room that ' +
    'allows it.'],
  ['INVULNERABILITY', 'Collect the gold star to block all damage for 6 seconds. Another star resets the timer. ' +
    'Protection also works while you drive. Pause stops the timer.'],
  ['SCREEN WIPE', 'A wipe pickup clears the screen. With perk A you can hold one wipe; a pickup stores when the slot ' +
    'is empty and goes off when it is full.'],
  ['BOARD', 'Move into a green BOARD marker to take over a damaged vehicle. On entry your vehicle blocks all damage ' +
    'for 1.5 seconds.'],
  ['VEHICLES', 'Each vehicle takes three hits and breaks down after 20 seconds of game time. Its gun and speed are ' +
    'fixed.'],
  ['SPONSOR GIFTS', 'After each room, choose one of three personal gifts. Tier colours run white, green, blue, orange ' +
    'and red. Luck improves later gifts. Open BONUSES under your score to see your totals. Bonuses last through downs ' +
    'and continues.'],
  ['DOORS', 'Clear the room, take one gift, then walk through a green exit. Purple doors lead to secret rooms; each ' +
    'secret room has a return door.'],
  ['ROOM ATTACKS', 'Enemies arrive for a while, then you clear the ones left. Harder rooms send more for longer. ' +
    'Prize rooms have no enemies, only a timer.'],
  ['NEW GUNS', 'Guns last 7 seconds. MINIGUN hits instantly. FLAME is a short cone that sets enemies on fire.'],
];

export const HELP_HEALTH = 'A hit costs 1 HP and gives you 3 seconds of protection. At 0 HP you go down; a teammate ' +
  'who stands over you for 5 seconds revives you. A shield blocks hits. Your own guns (the handgun, and the ' +
  'Veteran\'s shotgun, SMG and rifle) never run out; E switches between them. Fast kills raise your cash ' +
  'multiplier. Earn 1 extra HP at each $250,000.';
export const HELP_TOUCH = 'The arena fits either screen direction. Tap the pause button for sound and display settings.';
export const HELP_ROOMS = 'Open a room guide to read its objective and controls. These guides do not start a new run.';
export const HELP_CREDITS = 'Original art and code. Music: Circuit 1. Twelve supplied announcer clips, plus original ' +
  'game calls. Display font: Luckiest Guy. An unofficial arcade homage.';
