// The show's voice: every recorded clip with its measured length, the announcer cues and host lines built from them,
// the host's line pools and the scheduling rules. Clip ids are paths under public/assets/audio/ without ".mp3", so the
// audio side finds each file from the id alone. Lengths were measured with ffprobe (voice-clips.test.ts re-checks
// them); `steps` is the played length at 60 steps a second, rounded up: ceil(seconds / rate x 60).

export interface VoiceClip {
  seconds: number;           // file length
  rate: number;              // playback rate: host recordings play 6% slower and lower, as in the original show
  steps: number;             // played length in steps
  caption: string;           // what is said ('' when not transcribed yet)
  source?: string;           // the supplied WAV it was encoded from, and that file's SHA-256
  sha256?: string;
}

// A line the show can say: an announcer cue (clips joined with a short gap) or a host recording.
export interface VoiceLine {
  variants: readonly (readonly string[])[]; // clip ids; variants rotate in order through a run
  priority: number;          // 1 optional ... 8 must be heard; forcing a request lifts 1 to 2
  repeatable?: boolean;      // may play again while already playing (a second wipe, another death)
  preempts?: boolean;        // cuts lower lines when requested (default: priority 4 and up)
  expiry?: number;           // steps a request may wait before it is dropped (default: by priority)
  phaseBound?: boolean;      // a waiting request is dropped when the room's phase changes
}

export const VOICE_CLIPS: Readonly<Record<string, VoiceClip>> = {
  'announcer/big-money': {seconds: 1.600068, rate: 1, steps: 97, caption: 'Big money!',
    source: 'Voice - Big Money.wav', sha256: '7d59f9778f1066b59ab3333bb2317755c0e4e553f605d0b01bacedf46f4a1894'},
  'announcer/big-prizes': {seconds: 1.635306, rate: 1, steps: 99, caption: 'Big prizes!',
    source: 'Voice - Big prizes!.wav', sha256: '0f0ee19153d40cb1fec255ee840680809ea2e6f985817df232e87faa3dd2441b'},
  'announcer/good-luck': {seconds: 0.679025, rate: 1, steps: 41, caption: 'Good luck!',
    source: 'Voice - Good luck!.wav', sha256: '47724de0a4d4be27cfc3a7269b2d0fc7e53354f15a13988b27962fa38a53e667'},
  'announcer/i-buy-that-for-a-dollar': {seconds: 1.736848, rate: 1, steps: 105, caption: 'I\'d buy that for a dollar!',
    source: 'Voice - I buy that for a dollar!.wav', sha256: '7b9765d3fe82db78d6533849abfed638da12d9e2346a6f2ba2a5cbbd9358f939'},
  'announcer/i-love-it': {seconds: 1.331338, rate: 1, steps: 80, caption: 'I love it!',
    source: 'Voice - I love it!.wav', sha256: '1daf60d7c2ce4812af5f67516d4f54c8cb75df8bdec83fdb8a25c597efc14e3c'},
  'announcer/ten-seconds': {seconds: 1.380385, rate: 1, steps: 83, caption: 'Ten seconds!',
    source: 'Voice - Ten seconds!.wav', sha256: '74e0f55a9c5b857f8a414232808a830fcafa52f36c099fd4079ce981e8a6fe34'},
  'announcer/youll-need-it': {seconds: 1.157574, rate: 1, steps: 70, caption: 'You\'ll need it!',
    source: 'Voice - You\'ll need it!.wav', sha256: '62d61a3a6e0645bcbaff27e41bc83698e0c5b323e6c91d74611505db48aa3000'},
  'announcer/bingo': {seconds: 0.908435, rate: 1, steps: 55, caption: 'Bingo!',
    source: 'Voice - Bingo!(1).wav', sha256: 'ac47104c479d4b88534905a4c36ff0f76fbf69fc005bf315a7f0323b2648660a'},
  'announcer/cheer-1': {seconds: 2.45, rate: 1, steps: 147, caption: 'Crowd cheers.',
    source: 'Voice - Cheer 1(1).wav', sha256: 'b1394335e7e2de98e0038c0c93ba4b12511cfd35aa546cafd064283582a72788'},
  'announcer/go': {seconds: 0.500998, rate: 1, steps: 31, caption: 'Go!',
    source: 'Voice - Go!(1).wav', sha256: 'eb88e7648912bfed91eba2819a9efbf9e61e7ad618dfa977e788f174f15bdb9f'},
  'announcer/yeah': {seconds: 0.897664, rate: 1, steps: 54, caption: 'Yeah!',
    source: 'Voice - YEAH!(1).wav', sha256: '8858dd3ce2c2e331dbe2a08e83f2936b212370df62ef48a47c625249f3c3e7c2'},
  'announcer/woo': {seconds: 0.62102, rate: 1, steps: 38, caption: 'Woo!',
    source: 'Voice - Woo!(1).wav', sha256: 'ecf2cb4ba482e2f1745d33c002fffb40e4c1f25ae24f28014a7ea886e4ad8510'},
  // The phase 2 recording was never transcribed; its caption stays empty until someone listens and writes it down.
  'voices/phase2': {seconds: 1.545986, rate: 0.94, steps: 99, caption: ''},
  'voices/warranty': {seconds: 1.617417, rate: 0.94, steps: 104, caption: 'That voids the warranty!'},
  'voices/expense': {seconds: 1.754708, rate: 0.94, steps: 113, caption: 'Put it on the company card!'},
  'voices/premium': {seconds: 2.205, rate: 0.94, steps: 141, caption: 'Your insurance premium just went up!'},
  'voices/helicopter': {seconds: 1.945958, rate: 0.94, steps: 125, caption: 'Here comes the traffic report!'},
  'voices/jeep': {seconds: 1.654083, rate: 0.94, steps: 106, caption: 'The company cars are here!'},
  'voices/tankline': {seconds: 2.166708, rate: 0.94, steps: 139, caption: 'Heavy metal. Light on safety!'},
  'voices/dead-air': {seconds: 2.693708, rate: 0.94, steps: 172, caption: 'Dead air! The audience wants your brains!'},
  'voices/zombie-line': {seconds: 1.664208, rate: 0.94, steps: 107, caption: 'They came back for the cash!'},
  'voices/graveyard': {seconds: 1.897958, rate: 0.94, steps: 122, caption: 'Welcome to the graveyard shift!'},
  'voices/board-ready': {seconds: 2.207833, rate: 0.94, steps: 141, caption: 'The keys are in it! Take the ride!'},
  'voices/boarded': {seconds: 1.926083, rate: 0.94, steps: 123, caption: 'You are now the designated driver!'},
  'voices/vehicle-lost': {seconds: 2.204042, rate: 0.94, steps: 141, caption: 'Please return your rental in one piece!'},
  'voices/fan-gift': {seconds: 2.933458, rate: 0.94, steps: 188, caption: 'A gift from a fan! Pick one. Keep it!'},
  'voices/sponsor-gift': {seconds: 2.632958, rate: 0.94, steps: 169, caption: 'Our sponsor has a gift. Choose wisely!'},
  'voices/killer-deal': {seconds: 1.54975, rate: 0.94, steps: 99, caption: 'Now that is a killer deal!'},
  'voices/cleanup': {seconds: 1.471958, rate: 0.94, steps: 94, caption: 'Cleanup in every aisle!'},
  'voices/overtime': {seconds: 2.07225, rate: 0.94, steps: 133, caption: 'Our legal team is working overtime!'},
  'voices/reunion': {seconds: 2.581458, rate: 0.94, steps: 165, caption: 'Look at that crowd! A family reunion!'},
};

const GO = 'announcer/go', LUCK = 'announcer/good-luck', NEED = 'announcer/youll-need-it';
const MONEY = 'announcer/big-money', PRIZES = 'announcer/big-prizes', LOVE = 'announcer/i-love-it';
const DOLLAR = 'announcer/i-buy-that-for-a-dollar';

export const VOICE_LINES: Readonly<Record<string, VoiceLine>> = {
  // Announcer cues.
  intro: {variants: [[GO, GO, GO]], priority: 6},
  wave: {variants: [[LUCK, NEED], [LUCK]], priority: 3},
  boss: {variants: [[LUCK, NEED]], priority: 3},
  bonus: {variants: [[MONEY, PRIZES]], priority: 3},
  win: {variants: [[MONEY, PRIZES, LOVE]], priority: 5},
  prize: {variants: [[PRIZES], [DOLLAR], [MONEY], [LOVE]], priority: 1},
  dollar: {variants: [[DOLLAR]], priority: 1},
  bigMoney: {variants: [[MONEY]], priority: 1},
  bigPrizes: {variants: [[PRIZES]], priority: 1},
  loveIt: {variants: [[LOVE]], priority: 1},
  luckNeed: {variants: [[LUCK, NEED]], priority: 3},
  shield: {variants: [[NEED]], priority: 2},
  boosted: {variants: [[LOVE]], priority: 2},
  tenSeconds: {variants: [['announcer/ten-seconds']], priority: 6, expiry: 27, phaseBound: true},
  nuke: {variants: [['announcer/bingo']], priority: 7, repeatable: true},
  death: {variants: [['announcer/cheer-1']], priority: 8, repeatable: true},
  // A burst of power-ups says "Yeah!" once or twice, not once per pickup: it may wait only 1.5 s and never cuts in.
  powerup: {variants: [['announcer/yeah'], ['announcer/woo']], priority: 4, repeatable: true, preempts: false,
    expiry: 90},
  idleGo: {variants: [[GO]], priority: 2, expiry: 90, phaseBound: true},
  // Host recordings.
  phase2: {variants: [['voices/phase2']], priority: 5},
  warranty: {variants: [['voices/warranty']], priority: 1},
  expense: {variants: [['voices/expense']], priority: 1},
  premium: {variants: [['voices/premium']], priority: 1},
  helicopter: {variants: [['voices/helicopter']], priority: 1},
  jeep: {variants: [['voices/jeep']], priority: 1},
  tankline: {variants: [['voices/tankline']], priority: 1},
  deadAir: {variants: [['voices/dead-air']], priority: 3},
  zombieLine: {variants: [['voices/zombie-line']], priority: 1},
  graveyard: {variants: [['voices/graveyard']], priority: 1},
  boardReady: {variants: [['voices/board-ready']], priority: 3},
  boarded: {variants: [['voices/boarded']], priority: 2},
  vehicleLost: {variants: [['voices/vehicle-lost']], priority: 4},
  fanGift: {variants: [['voices/fan-gift']], priority: 2},
  sponsorGift: {variants: [['voices/sponsor-gift']], priority: 2},
  killerDeal: {variants: [['voices/killer-deal']], priority: 1},
  cleanup: {variants: [['voices/cleanup']], priority: 1},
  overtime: {variants: [['voices/overtime']], priority: 1},
  reunion: {variants: [['voices/reunion']], priority: 1},
};

// The host's quip decks. Each is shuffled from the run's seed and dealt without repeats until it runs out.
export const HOST_POOLS: Readonly<Record<string, readonly string[]>> = {
  prizes: ['dollar', 'bigMoney', 'bigPrizes', 'loveIt', 'killerDeal', 'expense'],
  streak: ['loveIt', 'warranty', 'cleanup', 'overtime', 'premium'],
  zombies: ['zombieLine', 'graveyard', 'reunion'],
  gifts: ['fanGift', 'sponsorGift'],
};

// Rooms whose wave opens with the host's "Dead air!" instead of the announcer's "Good luck!".
export const DEAD_AIR_ROOMS: readonly string[] = ['dead', 'coldstore', 'coldfeed'];

// The first time each vehicle type shows up in a run, the host introduces it.
export const VEHICLE_INTROS: Readonly<Record<string, string>> = {jeep: 'jeep', helicopter: 'helicopter', tank: 'tankline'};

// Scheduling rules, in steps (60 a second) unless named in seconds.
export const VOICE_RULES = {
  lineGap: 6,                // after a line ends, before the next starts (0.10 s)
  cutGap: 1,                 // after a line is cut short
  joinGapSeconds: 0.14,      // silence between the clips of a cue
  quietAfterEnd: 75,         // an optional line waits 1.25 s after the last line ended...
  quietAfterStart: 228,      // ...and 3.8 s after it started
  repeatAfter: 600,          // and never repeats the same clips within 10 s
  queueCap: 3,               // waiting lines, not counting repeatable ones
  expiryByPriority: [0, 84, 156, 300], // priority 1, 2, and 3 and up: 1.4 s, 2.6 s, 5 s
  captionAfter: 1,           // seconds a caption stays after its line
  idleCaptionAfter: 3,       // the exit reminder's caption stays longer
  announceMax: 2.2,          // seconds a banner shows at most
  announceCaption: 5,        // seconds an announcement's caption shows
} as const;
