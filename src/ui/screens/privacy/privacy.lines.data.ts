// The privacy notice and game terms, shown inside the game (PRIVACY and TERMS on the title), one line per paragraph
// (AI Hub Languages v1). They must stay true to what the game stores and shares: change them with that, and the
// wording only when the owner asks. Rewritten 2026-11-18 when sign-in, online scores, the database and the game's own
// online connection were removed (plan 1.5); the owner approves this wording. Moved into lines word for word.
export const PRIVACY_LINES = {
  lines: {
    'privacy.eyebrow': 'BIG MONEY BIG PRIZES TV / PLAYER INFORMATION',
    'privacy.title': 'PRIVACY & TERMS',
    'privacy.tab.privacy': 'PRIVACY',
    'privacy.tab.terms': 'TERMS',
    'privacy.updated': 'Updated November 18, 2026 · Operated by Michael Crosato',
    'privacy.nothing.title': 'Nothing leaves your device',
    'privacy.nothing.text': 'This game collects nothing about you and sends nothing anywhere. There are no accounts, ' +
      'no sign-in, no online scores, no analytics and no ads.',
    'privacy.saved.title': 'What is saved here',
    'privacy.saved.text': 'Your settings, contestants, Prize Money, player records and saved rooms are kept in this ' +
      'browser\'s storage on this device. Nobody else can see them.',
    'privacy.deleting.title': 'Deleting it',
    'privacy.deleting.text': 'Clear this site\'s data in your browser\'s settings to remove everything the game saved.',
    'privacy.friends.title': 'Playing with friends on 52in1',
    'privacy.friends.text': 'When you play a round with friends on 52in1, the players\' moves and the game\'s state ' +
      'travel between their copies of the game through 52in1, under 52in1\'s own privacy notice. The game itself ' +
      'opens no connection.',
    'privacy.terms.free': 'Big Money Big Prizes TV is a free arcade game for entertainment. All money, merchandise, ' +
      'jackpots, and prizes shown in the game are fictional. They cannot be redeemed for money, goods, or other ' +
      'rewards.',
    'privacy.terms.changes': 'Game rules may change. Bugs and cleared browser storage can affect saved progress. ' +
      'These terms do not remove rights you have under applicable law.',
    'privacy.contact': 'For game or privacy questions, contact michael.crosato@gmail.com.',
  },
  notes: {
    'privacy.eyebrow': 'The privacy notice and terms are owner-approved: translate them faithfully, adding nothing.',
    'privacy.updated': 'The date the notice was last changed, and who runs the game (a person\'s name: keep it).',
    'privacy.friends.text': '52in1 is the name of the game collection the game is played in: keep it.',
    'privacy.contact': 'Keep the email address exactly as written.',
  },
} as const;
