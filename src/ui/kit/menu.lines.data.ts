// Words every menu shares (AI Hub Languages v1): Back, Cancel, Done, the replay saver and the confirm screen. Labels
// shown in capitals are written in natural case and capitalised as they are shown.
export const MENU_LINES = {
  lines: {
    'menu.back': '← Back',
    'menu.back_spoken': 'Back',
    'menu.cancel': 'Cancel',
    'menu.done': 'Done',
    'menu.changes_apply': 'Changes apply at once.',
    'menu.dev_tools': 'Developer tools',
    'menu.main_menu': 'Main menu',
    'menu.player_records': 'Player records',
    'menu.circuit_map': 'Circuit map',
    'menu.how_to_play': 'How to play',
    'menu.settings': 'Settings',
    'menu.room_editor': 'Room editor',
    'menu.leave_game': 'Leave game',
    'menu.sound_on': 'Sound on',
    'menu.sound_off': 'Sound off',
    'menu.current_run': 'Current run',
    'replay.save': 'Save replay',
    'replay.saved': 'Replay saved.',
    'replay.empty': 'Nothing recorded yet.',
    'replay.failed': 'The replay could not be saved.',
  },
  notes: {
    'menu.back': 'The button at the top of every menu that goes back. The arrow points back (left in English).',
    'menu.back_spoken': 'What screen readers say for the Back button.',
    'menu.done': 'Closes a menu: shown in capitals.',
    'menu.sound_on': 'A button that turns the sound off when pressed; it says the sound is on now. Shown in capitals.',
    'menu.current_run': 'The small heading over a question about the run being played: shown in capitals.',
  },
  max: {'menu.done': 12, 'menu.sound_on': 14, 'menu.sound_off': 14},
} as const;
