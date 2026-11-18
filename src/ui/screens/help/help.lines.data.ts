// The words of How to play and the Settings key table (AI Hub Languages v1). Every binding is listed, including the
// gamepad ones the old help left out; checked against the rebuilt rules, not copied blind. The perks are listed from
// the perk table. The key tables name every device's buttons at once (key names on a US layout, kept as letters);
// sentences that tell the player what to press use {key:action} tags. Terms are shown in capitals.
export const HELP_LINES = {
  lines: {
    'help.eyebrow': 'Game guide',
    'help.title': 'How to play',
    'help.tabs.controls': 'Controls',
    'help.tabs.rules': 'Game rules',
    'help.tabs.rooms': 'Room guides',
    'help.sections': 'How to play sections',
    'help.perks_title': 'Perks · Equip them in your contestant hub',
    'help.perk_text': {one: '{text} ({count} slot, {points} points.)', other: '{text} ({count} slots, {points} points.)'},
    'help.devices': 'Keyboard, mouse, gamepad, and touch.',
    'help.credits_title': 'Game credits',
    'help.keys.move.term': 'Move',
    'help.keys.move.text': 'W A S D · Left stick',
    'help.keys.aim.term': 'Aim + fire',
    'help.keys.aim.text': 'Arrow keys · I J K L · Right stick\nOr aim with the mouse and hold the left button. Right ' +
      'trigger fires.',
    'help.keys.perk.term': 'Perk',
    'help.keys.perk.text': 'Space · Left trigger or a bumper · ordinary rooms only',
    'help.keys.room.term': 'Room action',
    'help.keys.room.text': 'T · Gamepad Y · the touch room button',
    'help.keys.vehicle.term': 'Vehicle / gun',
    'help.keys.vehicle.text': 'E · Gamepad B · the touch EXIT button leaves a vehicle; on foot, the GUN button ' +
      'switches guns',
    'help.keys.pause.term': 'Pause',
    'help.keys.pause.text': 'Escape or P · Gamepad Start',
    'help.keys.map.term': 'Map',
    'help.keys.map.text': 'Q · Gamepad Select',
    'help.keys.camera.term': 'Camera',
    'help.keys.camera.text': 'Z changes between the full arena and close view.',
    'help.keys.sound.term': 'Sound',
    'help.keys.sound.text': 'M mutes or unmutes. F toggles full screen.',
    'help.controls.move.term': 'Move',
    'help.controls.move.text': 'W A S D · Left stick',
    'help.controls.aim.term': 'Aim + fire',
    'help.controls.aim.text': 'Arrow keys · I J K L · Right stick\nOr aim with the mouse and hold left click. Right ' +
      'trigger fires.',
    'help.controls.touch.term': 'Touch',
    'help.controls.touch.text': 'Drag on the left to move and fire automatically.\nDrag on the right to aim and fire.' +
      '\nChange automatic fire in Settings → Controls.',
    'help.controls.room.term': 'Room action',
    'help.controls.room.text': 'T · Gamepad Y · the room button on touch screens. Themed rooms name it: BOMB, EMP, ' +
      'MAGNET, POTION…',
    'help.controls.leave.term': 'Leave / switch',
    'help.controls.leave.text': 'E · Gamepad B · the touch EXIT button leaves a vehicle. On foot, E, B or the GUN ' +
      'button switches to your next own gun (the Veteran carries four).',
    'help.controls.pause.term': 'Pause',
    'help.controls.pause.text': 'Escape / P · Gamepad Start · the pause button at the top right',
    'help.controls.map.term': 'Map',
    'help.controls.map.text': 'Q · Gamepad Select · the pause menu\nInspect room rules, exits and secret clues. ' +
      'Travel through doors during play.',
    'help.controls.camera.term': 'Camera',
    'help.controls.camera.text': 'Z changes between the full arena and close view. In portrait, the full arena turns ' +
      'to fit the tall screen; up stays up. Each screen direction keeps its choice.',
    'help.controls.sound.term': 'Sound',
    'help.controls.sound.text': 'M mutes or unmutes at any time. F toggles full screen.',
    'help.controls.menus.term': 'Menus',
    'help.controls.menus.text': 'Arrow keys or the D-pad move between buttons. Enter or A chooses. Escape or B goes ' +
      'back. Bumpers change tabs.',
    'help.goal': 'One route of nine levels ends at the House. Clear a room, take one sponsor gift, then use a door. ' +
      'Meet a room\'s secret requirement to open its purple door. Open the map with {key:map}; change the view with ' +
      '{key:camera}.',
    'help.rules.contestants.term': 'Contestants',
    'help.rules.contestants.text': 'Start Show asks which of your three contestants plays (or the Veteran, for ' +
      'testing). Every show banks its winnings as Prize Money, which buys upgrades, perk slots, perks and Challenge ' +
      'Cards in the hub. Both sides of a stat pair at level 3 open its slider: lean it toward the stat you want more ' +
      'of. A win opens a Prize Box with a free unlock (two for an S-rank show).',
    'help.rules.perks.term': 'Perks',
    'help.rules.perks.text': 'Unlock perks in the hub with Prize Money. Each one takes perk slots and perk points; ' +
      'wear as many as yours allow, with one Space-bar perk and one size perk (Gigantaur or Tiny Tim) at a time.',
    'help.rules.cards.term': 'Challenge Cards',
    'help.rules.cards.text': 'Pick a card in the hub before a show. Each makes the show harder or easier for the ' +
      'whole team, and most change your Prize Bonus.',
    'help.rules.reroll.term': 'Re-roll (RRRR)',
    'help.rules.reroll.text': 'While sponsor gifts are on offer, walk onto the RE-ROLL pad at the bottom right for ' +
      'three new gifts. Your RRRR stat says how many re-rolls you get each show.',
    'help.rules.themed_route.term': 'Themed route',
    'help.rules.themed_route.text': 'Solo, the Money Pit also opens its south door: every themed room in a random ' +
      'order, an ordinary level every third room, and the House at the end. The north door keeps the nine levels.',
    'help.rules.themed_rooms.term': 'Themed rooms',
    'help.rules.themed_rooms.text': 'Perks are switched off in themed rooms (the Health they give stays). Earned ' +
      'sponsor stats stay active. You keep the guns and vehicle a room allows; others give way to its own gun, and ' +
      'a vehicle waits outside for the next room that allows it.',
    'help.rules.invulnerability.term': 'Invulnerability',
    'help.rules.invulnerability.text': 'Collect the gold star to block all damage for 6 seconds. Another star resets ' +
      'the timer. Protection also works while you drive. Pause stops the timer.',
    'help.rules.bingo.term': 'Bingo',
    'help.rules.bingo.text': 'A Bingo pickup clears the screen. With Deep Pockets you can hold one: a pickup is ' +
      'stored when your pocket is empty and goes off when it is full.',
    'help.rules.board.term': 'Board',
    'help.rules.board.text': 'Move into a green BOARD marker to take over a damaged vehicle. On entry your vehicle ' +
      'blocks all damage for 1.5 seconds.',
    'help.rules.vehicles.term': 'Vehicles',
    'help.rules.vehicles.text': 'Each vehicle takes three hits and breaks down after 20 seconds of game time. Its gun ' +
      'and speed are fixed.',
    'help.rules.gifts.term': 'Sponsor gifts',
    'help.rules.gifts.text': 'After each room, choose one of three personal gifts. Tier colours run white, green, ' +
      'blue, orange and red. Luck improves later gifts. Open BONUSES under your money total to see your totals. ' +
      'Bonuses last through downs and continues.',
    'help.rules.doors.term': 'Doors',
    'help.rules.doors.text': 'Clear the room, take one gift, then walk through a green exit. Purple doors lead to ' +
      'secret rooms; each secret room has a return door.',
    'help.rules.attacks.term': 'Room attacks',
    'help.rules.attacks.text': 'Enemies arrive for a while, then you clear the ones left. Harder rooms send more for ' +
      'longer. Prize rooms have no enemies, only a timer.',
    'help.rules.guns.term': 'New guns',
    'help.rules.guns.text': 'Guns last 7 seconds. MINIGUN hits instantly. FLAME is a short cone that sets enemies on ' +
      'fire.',
    'help.health': 'A hit costs 1 HP and gives you 3 seconds of protection. At 0 HP you go down; a teammate who ' +
      'stands over you for 5 seconds revives you. A shield blocks hits. Your own guns (the handgun, and the ' +
      'Veteran\'s shotgun, SMG and rifle) never run out; switch between them with {key:gun}. Fast kills raise your ' +
      'cash multiplier. Earn 1 extra HP at each $250,000.',
    'help.touch': 'The arena fits either screen direction. Tap the pause button for sound and display settings.',
    'help.rooms': 'Open a room guide to read its objective and controls. These guides do not start a new run.',
    'help.credits': 'Original art, code and music, all made for this game. Display font: Luckiest Guy. An ' +
      'unofficial arcade homage.',
  },
  notes: {
    'help.keys.move.text': 'Every device\'s controls for this action: keys on a US layout (keep the letters), the ' +
      'gamepad\'s, and touch. The same for every help.keys and help.controls text.',
    'help.controls.room.text': 'BOMB, EMP, MAGNET and POTION are the names of themed rooms\' action buttons.',
    'help.perk_text': 'A perk\'s description, then what it takes: perk slots ({count}) and perk points.',
    'help.credits': 'Luckiest Guy is the name of a font: keep it.',
  },
} as const;
