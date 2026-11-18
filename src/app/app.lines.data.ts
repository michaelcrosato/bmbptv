// What the app itself says (AI Hub Languages v1): the page's own words (index.html: data-line for text,
// data-line-label for what screen readers hear, filled at boot; the HTML keeps the English for a page without
// scripts), screen-reader notices for the view and sound toggles, and the messages when a part of the game fails to
// load or the show crashes.
export const APP_LINES = {
  lines: {
    'page.no_canvas': 'Your browser must support Canvas 2D to play this game.',
    'page.canvas': 'Twin-stick arena game. Move with {key:move}. Aim and shoot with {key:aim}. {key:perk} uses your ' +
      'starting perk in ordinary rooms. {key:room} uses a themed room\'s action. {key:pause} pauses. On a touch ' +
      'screen, drag left to move and auto-fire, and drag right to aim.',
    'page.status': 'Game status',
    'page.policies': 'Game policies',
    'app.view.near': 'Close view follows your player.',
    'app.view.portrait': 'Full portrait arena. Controls follow the screen.',
    'app.view.all': 'Full arena view.',
    'app.sound.off': 'Sound off.',
    'app.sound.on': 'Sound on.',
    'app.dev_failed': 'Dev Mode could not load. Reload the page to try again.',
    'app.editor_failed.title': 'Reload the game?',
    'app.editor_failed.accept': 'Reload',
    'app.editor_failed.copy': 'The room editor could not load. The game may have been updated since this page opened.',
    'app.crashed': 'Broadcast interrupted. Restart the show to try again.',
  },
  notes: {
    'page.canvas': 'What screen readers say for the game\'s canvas: how to play. The controls are filled in for the ' +
      'device in use. (The arena itself never mirrors: the canvas stays left to right.)',
    'app.view.near': 'Said to screen-reader users when the arena view changes.',
    'app.crashed': 'Said to screen-reader users when the game stops on an error; the pause menu offers a restart.',
  },
} as const;
