// The app contract: the composition roots (main.ts, main-test.ts) create the app with the room registries and every
// tuning declaration; the test build reaches it through testing/.
export {GameApp} from './game-app.ts';
export type {AppDeps} from './game-app.ts';
export {STEP_SECONDS} from './frame/frame-loop.ts';
// The test build's helpers build run configs through the app's contract (testing may import only app).
export {routeConfig, practiceConfig, runPlayer} from '../sim/sim-api.ts';
export type {PerkId, RunConfig} from '../sim/sim-api.ts';
