// The screens' way into a show: choosing a contestant (START on the title, PLAY AGAIN, a route restart), and START
// THE SHOW in the hub, which starts the route as the selected contestant.
import {routeConfig} from '../../sim/sim-api.ts';
import type {GameApp} from '../game-app.ts';

// hub: straight on to the selected contestant's hub, over the choice (so Back reaches it).
export function openContestants(app: GameApp, hub = false): void {
  app.ui.close();
  app.setMode('contestants');
  app.ui.open('contestants');
  if (hub && app.contestants.local()) app.ui.open('hub');
}

// The route with the contestant's perks, upgrades and Challenge Cards; nobody selected: choose one first.
export function startShow(app: GameApp): void {
  const me = app.contestants.local();
  if (me) app.startRun(routeConfig([me.player], false, me.cards)); else openContestants(app);
}
