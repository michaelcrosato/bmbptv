// Protocol constants: every size, rate, window and timer of online co-op, in one place. These are transport
// numbers, not gameplay tuning (team rules and their values live in sim/team).

export const NET = {
  maxPlayers: 4,
  // Messages. WebRTC data channels reliably carry about 64 KB per message; a bigger message goes out in parts.
  maxMessageBytes: 60000,
  partChars: 16000,          // UTF-16 units per part: at most 48 KB of UTF-8
  maxParts: 128,             // the largest message: 128 parts, about 2 MB
  partMs: 3000,              // an incomplete message is dropped after this long
  partsInFlight: 6,          // incomplete messages kept per link
  rateLimit: 240,            // messages a guest may send per second; later ones are dropped
  sendBufferFast: 100000,    // back-pressure: the fast channel drops a message above this many buffered bytes
  sendBufferReliable: 1000000,
  // Timers.
  wireMs: 50,                // the network timer: pings, silence, and snapshots while the host takes no steps
  snapSteps: 2,              // the host sends a snapshot every 2 steps (30 a second, about 150 KB/s a guest)...
  crowdSnapSteps: 3,         // ...or every 3 with three guests, so its upload stays under about 2.5 Mbit/s
  pingMs: 1000,
  waitMs: 3500,              // a guest in play with no snapshot this long shows WAITING FOR THE HOST
  silenceMs: 12000,          // a link with no message this long is closed
  awayMs: 4000,              // during a run, a guest silent this long leaves play until its messages come back
  knockMs: 400,              // two-tab link: how often a guest knocks until the host answers
  joinMs: 10000,             // two-tab link: no answer this long means no host
  rejectCloseMs: 150,
  // Inputs.
  inputWindow: 120,          // unacknowledged input frames a guest keeps, and resends in every input message
  catchUp: 3,                // the host applies at most this many of a guest's frames in one step...
  catchUpAfter: 6,           // ...and only when more than this many are queued (hubCatchUpAfter over 52in1)
  creditCap: 0.3,            // seconds of waited time the host may spend catching up (the frame loop's backlog cap)
  spareSteps: 60,            // the host counts each guest's spare frames (waiting beyond the one a step takes) in
  spareSpans: 4,             // 1 s spans; more than one frame that waited through the last 4 s is delay the guest
  spareKeep: 1,              // does not need (one is kept against the odd late frame): one goes with the next,
  drainEvery: 8,             // at most every 8 steps (the player moves 12% faster meanwhile)
  // Snapshots and events.
  history: 40,               // snapshots the host and a guest keep as delta bases (2 s)
  eventsPerMessage: 512,
  eventBacklog: 2048,        // events waiting to be sent to one guest; the oldest effects are dropped first
  // Guest drawing. Other entities are drawn behind the newest snapshot by half the snapshot spacing, plus how much
  // snapshots' arrival times have spread over the last few seconds, plus a margin: about 3 steps on a steady network.
  bufferTicks: 4,            // until enough snapshots have arrived to measure
  bufferMin: 2, bufferMax: 12, bufferMargin: 1,
  spreadSnaps: 60,           // snapshots (3 s) whose arrival times are measured
  resetTicks: 45,            // a gap this long (750 ms) restarts the playback clock
  rateSpan: 30,              // steps over which the playback rate closes the gap to the buffer (500 ms)
  rateMin: 0.9, rateMax: 1.15,
  jumpUnits: 90,             // a move longer than max(jumpUnits, jumpPerTick × steps) is a teleport, not a glide
  jumpPerTick: 13.4,
  snapUnits: 160,            // a correction longer than this snaps; shorter ones fade out
  errorDecay: 14,            // per second
  musicDrift: 2,             // seconds a guest's music may drift from the host's
  // 52in1 (decision 0019): what one copy sends through the hub's session channel. The hub drops a message over 16 KB
  // and any beyond 20 a second (bursts to 40); these stay under both.
  hubBytes: 16000,           // JSON bytes per hub message, counted in UTF-8
  hubRate: 16,               // hub messages a second, with a burst of...
  hubBurst: 3,               // ...three more: never more than 19 in any second
  hubItems: 4096,            // messages packed into one hub message
  hubSnapSteps: 4,           // the host broadcasts a snapshot every 4 steps (15 a second) to every guest at once...
  hubIdleMs: 200,            // ...and every 200 ms while it takes no steps
  hubHoldMs: 100,            // the host's other messages wait at most this long to ride with the next snapshot
  hubCatchUpAfter: 10,       // a guest's frames come about four at a time: the host catches up only past ten (net lab
                             // at 150 ms ping, 50 ms jitter, 5% loss: 6 left its player still 500 times a minute)
  // Identity.
  codeLength: 8,
  tokenLength: 24,
  nameLength: 16,
} as const;

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
