// What each action is called on the device in use, for `{key:action}` tags in lines (AI Hub Languages v1, *Controls*).
// Keys are read by their place (KeyboardEvent.code), so these name the place on a US layout. A pad's names follow its
// make (plan 5.3): `pad_playstation` and `pad_xbox`, with `pad` for any other controller.
export const CONTROL_LINES = {
  lines: {
    'control.move.keyboard': 'W A S D', 'control.move.pad': 'the left stick', 'control.move.touch': 'the left side',
    'control.aim.keyboard': 'the arrow keys or the mouse', 'control.aim.pad': 'the right stick',
    'control.aim.touch': 'the right side',
    'control.fire.keyboard': 'the arrow keys or a left click', 'control.fire.pad': 'R2 or the right stick',
    'control.fire.touch': 'the right side',
    'control.perk.keyboard': 'Space', 'control.perk.pad': 'L1, R1 or L2', 'control.perk.touch': 'the PERK button',
    'control.room.keyboard': 'T', 'control.room.pad': 'Y (△)', 'control.room.touch': 'the room button',
    'control.exit.keyboard': 'E', 'control.exit.pad': 'B (○)', 'control.exit.touch': 'the EXIT button',
    'control.gun.keyboard': 'E', 'control.gun.pad': 'B (○)', 'control.gun.touch': 'the GUN button',
    'control.pause.keyboard': 'Esc or P', 'control.pause.pad': 'Options', 'control.pause.touch': 'the pause button',
    'control.map.keyboard': 'Q', 'control.map.pad': 'Create', 'control.map.touch': 'the map button',
    'control.camera.keyboard': 'Z', 'control.camera.pad': 'the view button', 'control.camera.touch': 'the view button',
    'control.confirm.keyboard': 'Enter', 'control.confirm.pad': 'A (✕)', 'control.confirm.touch': 'a tap',
    'control.back.keyboard': 'Esc', 'control.back.pad': 'B (○)', 'control.back.touch': 'Back',
    'control.mute.keyboard': 'M', 'control.mute.pad': 'M', 'control.mute.touch': 'the sound button',
    'control.fullscreen.keyboard': 'F', 'control.fullscreen.pad': 'F', 'control.fullscreen.touch': 'full screen',
    'control.fire.pad_playstation': 'R2 or the right stick', 'control.fire.pad_xbox': 'RT or the right stick',
    'control.perk.pad_playstation': 'L1, R1 or L2', 'control.perk.pad_xbox': 'LB, RB or LT',
    'control.room.pad_playstation': '△', 'control.room.pad_xbox': 'Y',
    'control.exit.pad_playstation': '○', 'control.exit.pad_xbox': 'B',
    'control.gun.pad_playstation': '○', 'control.gun.pad_xbox': 'B',
    'control.pause.pad_playstation': 'Options', 'control.pause.pad_xbox': 'Menu',
    'control.map.pad_playstation': 'Create or the touchpad', 'control.map.pad_xbox': 'View',
    'control.confirm.pad_playstation': '✕', 'control.confirm.pad_xbox': 'A',
    'control.back.pad_playstation': '○', 'control.back.pad_xbox': 'B',
  },
  notes: {
    'control.room.pad_playstation': 'The Triangle button\'s symbol. Keep the symbol as it is.',
    'control.move.keyboard': 'Fills {key:move} in a sentence such as "Move with {key:move}." Key names on a US layout.',
  },
} as const;
