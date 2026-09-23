// Supplied announcer recordings. The embedded WAV bytes are unchanged.
// Cues join these clips in memory. Their playback rate stays at 1.
/** @type {Record<string, string>} */
export const ANNOUNCER_RECORDINGS = {
  'clipMoney': 'assets/audio/announcer/clipMoney.mp3',
  'clipPrizes': 'assets/audio/announcer/clipPrizes.mp3',
  'clipLuck': 'assets/audio/announcer/clipLuck.mp3',
  'clipDollar': 'assets/audio/announcer/clipDollar.mp3',
  'clipLove': 'assets/audio/announcer/clipLove.mp3',
  'clipTen': 'assets/audio/announcer/clipTen.mp3',
  'clipNeed': 'assets/audio/announcer/clipNeed.mp3',
  'clipBingo': 'assets/audio/announcer/clipBingo.mp3',
  'clipCheer': 'assets/audio/announcer/clipCheer.mp3',
  'clipGo': 'assets/audio/announcer/clipGo.mp3',
  'clipYeah': 'assets/audio/announcer/clipYeah.mp3',
  'clipWoo': 'assets/audio/announcer/clipWoo.mp3',
};
/** @type {Record<string, { file: string, text: string, sha256: string }>} */
export const ANNOUNCER_CLIP_INFO = {
  'clipMoney': {
    'file': 'Voice - Big Money.wav',
    'text': 'Big money!',
    'sha256': '7d59f9778f1066b59ab3333bb2317755c0e4e553f605d0b01bacedf46f4a1894',
  },
  'clipPrizes': {
    'file': 'Voice - Big prizes!.wav',
    'text': 'Big prizes!',
    'sha256': '0f0ee19153d40cb1fec255ee840680809ea2e6f985817df232e87faa3dd2441b',
  },
  'clipLuck': {
    'file': 'Voice - Good luck!.wav',
    'text': 'Good luck!',
    'sha256': '47724de0a4d4be27cfc3a7269b2d0fc7e53354f15a13988b27962fa38a53e667',
  },
  'clipDollar': {
    'file': 'Voice - I buy that for a dollar!.wav',
    'text': "I'd buy that for a dollar!",
    'sha256': '7b9765d3fe82db78d6533849abfed638da12d9e2346a6f2ba2a5cbbd9358f939',
  },
  'clipLove': {
    'file': 'Voice - I love it!.wav',
    'text': 'I love it!',
    'sha256': '1daf60d7c2ce4812af5f67516d4f54c8cb75df8bdec83fdb8a25c597efc14e3c',
  },
  'clipTen': {
    'file': 'Voice - Ten seconds!.wav',
    'text': 'Ten seconds!',
    'sha256': '74e0f55a9c5b857f8a414232808a830fcafa52f36c099fd4079ce981e8a6fe34',
  },
  'clipNeed': {
    'file': "Voice - You'll need it!.wav",
    'text': "You'll need it!",
    'sha256': '62d61a3a6e0645bcbaff27e41bc83698e0c5b323e6c91d74611505db48aa3000',
  },
  'clipBingo': {
    'file': 'Voice - Bingo!(1).wav',
    'text': 'Bingo!',
    'sha256': 'ac47104c479d4b88534905a4c36ff0f76fbf69fc005bf315a7f0323b2648660a',
  },
  'clipCheer': {
    'file': 'Voice - Cheer 1(1).wav',
    'text': 'Crowd cheers.',
    'sha256': 'b1394335e7e2de98e0038c0c93ba4b12511cfd35aa546cafd064283582a72788',
  },
  'clipGo': {
    'file': 'Voice - Go!(1).wav',
    'text': 'Go!',
    'sha256': 'eb88e7648912bfed91eba2819a9efbf9e61e7ad618dfa977e788f174f15bdb9f',
  },
  'clipYeah': {
    'file': 'Voice - YEAH!(1).wav',
    'text': 'Yeah!',
    'sha256': '8858dd3ce2c2e331dbe2a08e83f2936b212370df62ef48a47c625249f3c3e7c2',
  },
  'clipWoo': {
    'file': 'Voice - Woo!(1).wav',
    'text': 'Woo!',
    'sha256': 'ecf2cb4ba482e2f1745d33c002fffb40e4c1f25ae24f28014a7ea886e4ad8510',
  },
};
// Every voice file by name: the host's lines plus the supplied announcer recordings.
/** @type {Record<string, string>} */
export const VOICES = {
  'phase2': 'assets/audio/voices/phase2.mp3',
  'warranty': 'assets/audio/voices/warranty.mp3',
  'expense': 'assets/audio/voices/expense.mp3',
  'premium': 'assets/audio/voices/premium.mp3',
  'helicopter': 'assets/audio/voices/helicopter.mp3',
  'jeep': 'assets/audio/voices/jeep.mp3',
  'tankline': 'assets/audio/voices/tankline.mp3',
  'deadAir': 'assets/audio/voices/deadAir.mp3',
  'zombieLine': 'assets/audio/voices/zombieLine.mp3',
  'graveyard': 'assets/audio/voices/graveyard.mp3',
  'boardReady': 'assets/audio/voices/boardReady.mp3',
  'boarded': 'assets/audio/voices/boarded.mp3',
  'vehicleLost': 'assets/audio/voices/vehicleLost.mp3',
  'fanGift': 'assets/audio/voices/fanGift.mp3',
  'sponsorGift': 'assets/audio/voices/sponsorGift.mp3',
  'killerDeal': 'assets/audio/voices/killerDeal.mp3',
  'cleanup': 'assets/audio/voices/cleanup.mp3',
  'overtime': 'assets/audio/voices/overtime.mp3',
  'reunion': 'assets/audio/voices/reunion.mp3',

  ...ANNOUNCER_RECORDINGS,
};
/** @typedef {{ variants: string[][], priority: number, repeatable?: boolean }} AnnouncerCue Clip sequences to rotate through. */
/**
 * @typedef {{ name: string, clips: string[], signature: string, priority: number, repeatable: boolean, mode: Mode, room: string,
 *   requested: number, expires: number, rate: number, text: string }} VoiceJob A queued announcer line (sayLocal).
 */
/** @type {Record<string, AnnouncerCue>} */
export const ANNOUNCER_CUES = {
  intro: { variants: [['clipGo', 'clipGo', 'clipGo']], priority: 6 },
  wave: { variants: [['clipLuck', 'clipNeed'], ['clipLuck']], priority: 3 },
  boss: { variants: [['clipLuck', 'clipNeed']], priority: 3 },
  bonus: { variants: [['clipMoney', 'clipPrizes']], priority: 3 },
  win: { variants: [['clipMoney', 'clipPrizes', 'clipLove']], priority: 5 },
  prize: { variants: [['clipPrizes'], ['clipDollar'], ['clipMoney'], ['clipLove']], priority: 1 },
  dollar: { variants: [['clipDollar']], priority: 1 },
  bigMoney: { variants: [['clipMoney']], priority: 1 },
  bigPrizes: { variants: [['clipPrizes']], priority: 1 },
  loveIt: { variants: [['clipLove']], priority: 1 },
  luckNeed: { variants: [['clipLuck', 'clipNeed']], priority: 3 },
  shield: { variants: [['clipNeed']], priority: 2 },
  boosted: { variants: [['clipLove']], priority: 2 },
  tenSeconds: { variants: [['clipTen']], priority: 6 },
  nuke: { variants: [['clipBingo']], priority: 7, repeatable: true },
  death: { variants: [['clipCheer']], priority: 8, repeatable: true },
  powerup: { variants: [['clipYeah'], ['clipWoo']], priority: 4, repeatable: true },
  idleGo: { variants: [['clipGo']], priority: 2 },
};
/** @type {Record<string, number>} */
export const VOICE_PRIORITY = {
  phase2: 5,
  vehicleLost: 4,
  deadAir: 3,
  boardReady: 3,
  boarded: 2,
  fanGift: 2,
  sponsorGift: 2,
};
