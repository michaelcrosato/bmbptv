// The privacy notice and game terms, shown inside the game (PRIVACY and TERMS on the title). They must stay true to
// what the game stores and shares: change them with that, and the wording only when the owner asks. Rewritten
// 2026-11-18 when sign-in, the leaderboard, the database and the game's own online connection were removed (plan
// 1.5); the owner approves this wording.
export const PRIVACY_TEXT = {
  eyebrow: 'BIG MONEY BIG PRIZES TV / PLAYER INFORMATION',
  title: 'PRIVACY & TERMS',
  tabs: {privacy: 'PRIVACY', terms: 'TERMS'},
  updated: 'Updated November 18, 2026 · Operated by Michael Crosato',
  privacy: [
    ['Nothing leaves your device', 'This game collects nothing about you and sends nothing anywhere. There are no ' +
      'accounts, no sign-in, no leaderboards, no analytics and no ads.'],
    ['What is saved here', 'Your settings, contestants, Prize Money, player records and saved rooms are kept in ' +
      'this browser\'s storage on this device. Nobody else can see them.'],
    ['Deleting it', 'Clear this site\'s data in your browser\'s settings to remove everything the game saved.'],
    ['Playing with friends on 52in1', 'When you play a round with friends on 52in1, the players\' moves and the ' +
      'game\'s state travel between their copies of the game through 52in1, under 52in1\'s own privacy notice. The ' +
      'game itself opens no connection.'],
  ],
  terms: [
    'Big Money Big Prizes TV is a free arcade game for entertainment. All money, merchandise, jackpots, and prizes ' +
      'shown in the game are fictional. They cannot be redeemed for money, goods, or other rewards.',
    'Game rules may change. Bugs and cleared browser storage can affect saved progress. These terms do not remove ' +
      'rights you have under applicable law.',
  ],
  contact: 'For game or privacy questions, contact michael.crosato@gmail.com.',
} as const;
