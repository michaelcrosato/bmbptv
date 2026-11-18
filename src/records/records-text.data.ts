// Every player-facing line of Player records and the contestant pass, by id. Placeholders are
// {name}; records-text.ts fills them. Verbatim from legacy index.html 110-121 and game.js 4364-4518, 8368-8458,
// with the fixes listed beside them.
export const RECORDS_TEXT = {
  eyebrow: 'BMBP / CONTESTANT ARCHIVE',
  heading: 'PLAYER RECORDS',
  back: '← Back',
  launch: 'Player records',
  tabs: {stats: 'STATS', prizes: 'PRIZE SHELF', achievements: 'ACHIEVEMENTS'},
  identityLocal: 'LOCAL CONTESTANT',
  defaultName: 'CONTESTANT {id}',
  buttons: {startFresh: 'START A FRESH RECORD'},
  toastTitle: 'ACHIEVEMENT UNLOCKED',
  toastMore: ' + {n} more',
  hero: {alive: 'TIME ALIVE', deaths: 'TIMES DOWN', kills: 'ENEMIES KILLED', prizeTypes: 'PRIZE TYPES'},
  groups: {history: 'SHOW HISTORY', combat: 'COMBAT', winnings: 'WINNINGS + PRIZES', circuit: 'CIRCUIT PROGRESS'},
  stats: {
    runs: 'Shows started', wins: 'House victories', longestLife: 'Longest life', continues: 'Continues used',
    shots: 'Shots fired', bestChain: 'Best kill chain', wipes: 'Screen wipes used', vehicles: 'Vehicles boarded',
    distance: 'Distance travelled', bestSolo: 'Best solo show', bestCoop: 'Best co-op team show',
    winnings: 'Lifetime winnings', prizeValue: 'Prize shelf value', toasters: 'Toasters taken home',
    levels: 'Levels cleared', secrets: 'Secrets discovered', secretRooms: 'Secret rooms entered',
    pickups: 'Pickups grabbed', gifts: 'Sponsor gifts chosen',
  },
  px: '{n} px',
  ofTotal: '{n} / {total}',
  howCountedSummary: 'How stats are counted',
  howCounted: 'Stats count active play, including co-op. Kills, downs, shots and pickups are yours; winnings, room ' +
    'discoveries and kill chains are shared in co-op. Menus, time spent down and the title demo do not add ' +
    'time alive. Boarding a vehicle counts separately from killing it.',
  prizeEach: '{money} each',
  prizeRare: 'RARE · 1% OF PRIZE DROPS',
  prizeCount: '{n} COLLECTED',
  prizeNone: 'NOT FOUND YET',
  awardDone: 'UNLOCKED',
  awardPercent: '{n}% COMPLETE',
  footnote: 'Lifetime stats, discoveries, and achievements survive new runs. Sponsor boosts last for their current run.',
  footnoteGuest: 'Your team is still playing while this record is open.',
  status: {
    ready: 'Progress saves on this device.',
    storageBlocked: 'Browser storage is unavailable. Progress lasts only for this open page.',
    unreadable: 'Your saved records could not be read, so saving is off to keep them safe. Start a fresh record to ' +
      'keep a backup copy and save again.',
    newer: 'Your records were saved by a newer version of the game, so this copy leaves them unchanged.',
  },
  pass: {
    kicker: 'CONTESTANT PASS', aria: 'Contestant pass',
    stateBrowser: 'SAVED IN THIS BROWSER',
    stateHeld: 'RECORDS NOT SAVING',                // saved records that cannot be read, or from a newer version
    statePage: 'SAVED FOR THIS PAGE ONLY',          // the browser keeps no saves
    best: 'BEST SHOW', kills: 'TAKEDOWNS', circuit: 'CIRCUIT', awards: 'AWARDS',
    remaining: '{left} to go',
  },
  spot: {
    noShows: ['No shows on record', 'Zero shows, zero scars, zero excuses. The audience is warmed up and slightly feral.'],
    almost: ['Almost: {award}', '{left}. {quip}'],
    oneShort: ['One prize short', 'Everything but the {prize}. It is in the warehouse. It is waiting. It knows.'],
    shelfDone: ['Prize shelf complete', 'All twelve prizes on one shelf. Management has questions and no answers.'],
    teamBest: ['Team best: {money}', 'Your best team show. Everyone who was there shares the bragging rights.'],
    winOnce: ['You broke the bank', 'The House paid out. Legal has asked you, politely, to stop.'],
    winMany: ['You broke the bank x{n}', 'The House paid out {n} times. Legal has asked you, politely, to stop.'],
    undefeated: ['The House is undefeated', '{n} shows in and it has not paid out once. It sent a fruit basket.'],
    backstage: ['Backstage: {n} of {total} secrets', 'The rest of those doors are still pretending to be walls.'],
    takedowns: ['{n} takedowns', 'Our stunt budget wept. Our ratings did not.'],
    longest: ['Longest life: {time}', 'Not one scratch for {time}. Beat that tonight.'],
    donated: ['Down {n} times', 'Every single one of them made excellent television.'],
    bestShow: ['Best show: {money}', 'Your personal record. Somebody has to beat it, and it should be you.'],
    rookie: ['Rookie stripe', 'Nine levels, one route, and a House that is entirely unimpressed so far.'],
    // Shown alone while the saved records cannot be used, so the pass never claims progress is kept when it is not.
    unreadable: ['Records on hold', 'Your saved records could not be read. Open Player records to keep a backup and ' +
      'start fresh.'],
    newer: ['Records on hold', 'A newer version of the game saved your records. This copy leaves them untouched.'],
    blocked: ['Records for this page only', 'This browser keeps no saves, so tonight\'s progress ends when the page ' +
      'closes.'],
  },
  // End-screen notes owned by the results screen, kept here so every records line lives in one table.
  notSaved: {practice: 'Practice only. Winnings and player records were not saved.',
    dev: 'No test winnings or player records were saved. '},
} as const;
