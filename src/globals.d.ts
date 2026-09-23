// Globals the page shares with its test environment and older browsers.
interface Window {
  __bmbp: any; // the test hook (src/testing/hook.js)
  __env: any; // the replay environment (tests/replay/env.js)
  __relay: any;
  __coopArgs: any;
  webkitAudioContext: typeof AudioContext;
}
