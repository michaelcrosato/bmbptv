// The title screen's words and the Language menu (AI Hub Languages v1). Each language in the menu is named in its
// own language, by the browser, never by a line.
export const TITLE_LINES = {
  lines: {
    'title.heading': 'Big Money Big Prizes TV — The Broadcast Circuit',
    'title.route_note': '9 levels · One route · Secrets to earn',
    'title.start': 'Start Show',
    'title.menus': 'Game menus',
    'title.more_menus': 'More game menus',
    'title.featured': 'Featured maps',
    'title.best': 'Best {money}',
    'language.button': 'Language',
    'language.button_spoken': 'Language: {language}',
    'language.eyebrow': 'Game options',
    'language.title': 'Language',
    'language.note': 'The game starts again in the language you choose.',
    'language.list': 'Languages',
    'language.current': '{language} · Now playing',
  },
  notes: {
    'title.heading': 'The game\'s full name for screen readers: "Big Money Big Prizes TV" is the show\'s name (kept); ' +
      '"The Broadcast Circuit" is its subtitle.',
    'title.route_note': 'Under Start Show: what one show is. Capitals.',
    'title.best': 'The best show\'s winnings, in the title\'s footer, such as "Best $12,500".',
    'language.button': 'The title-screen button that opens the Language menu.',
    'language.current': 'In the Language menu, the language shown now: {language} is its name in itself.',
  },
  max: {'language.button': 16},
} as const;
