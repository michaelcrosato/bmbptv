// The test API, loaded only by the test build (main-test.ts): Playwright drives and inspects the game through
// window.__bmbp. Never shipped in the main bundle.
import type {GameApp} from '../app/app-api.ts';

export interface TestApi {
  mode(): string;
  world(): unknown;
  startRoute(perk?: string): void;
  steps(n: number): void;
}

export function installTestApi(app: GameApp, win: Window): void {
  const api: TestApi = {
    mode: () => app.mode,
    world: () => JSON.parse(JSON.stringify(app.world)),
    startRoute: (perk = 'A') => app.startRoute(perk),
    steps: n => app.advance(n),
  };
  (win as unknown as {__bmbp: TestApi}).__bmbp = api;
}
