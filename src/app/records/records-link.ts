// Player records join the app here: counting runs that count, toasting awards, and saving when the page hides.
// Every player of one show uses the run's seed as its run id, so a co-op host and its guests agree without a message.
import {createRecords, RECORDS_TEXT, type AwardNews, type Records} from '../../records/records-api.ts';
import type {Store} from '../../persistence/persistence-api.ts';
import type {SimEvent, World} from '../../sim/sim-api.ts';

export class RecordsLink {
  readonly records: Records;
  private counting = '';                 // the run id being counted, or ''
  private toast: (title: string, text: string) => void = () => undefined;
  private readonly win: Window;

  constructor(store: Store, win: Window) {
    this.win = win;
    const loc = win.location;
    this.records = createRecords({store, cloud: {
      fetch: (input, init) => win.fetch(input, init),
      href: () => loc.href,
      navigate: url => loc.assign(url),
      replaceUrl: url => win.history.replaceState(null, '', url),
    }});
  }

  start(toast: (title: string, text: string) => void): void {
    this.toast = toast;
    void this.records.connect().catch(() => undefined);
    this.win.addEventListener('pagehide', () => this.records.flush());
    this.win.document.addEventListener('visibilitychange', () => {
      if (this.win.document.hidden) this.records.onHidden();
    });
    this.win.addEventListener('online', () => this.records.onOnline());
    this.win.addEventListener('storage', e => this.records.onStorage(e.key));
  }

  // After every step (solo, host) or snapshot (guest).
  observe(world: World | null, localPid: number, events: readonly SimEvent[]): void {
    if (!world) return;
    const id = world.config.records && world.config.kind !== 'demo' ? `show-${world.seed}` : '';
    if (id !== this.counting) {
      this.stop();
      if (id) { this.records.beginRun(world, localPid, id); this.counting = id; }
    }
    if (this.counting) this.announce(this.records.observe(events, world));
  }

  // Leaving a run: the title, Dev Mode taking over, a co-op disconnect.
  stop(): void {
    if (!this.counting) return;
    this.counting = '';
    this.announce(this.records.endRun());
  }

  tick(now: number): void { this.records.tick(now); }

  private announce(news: readonly AwardNews[]): void {
    for (const award of news) this.toast(RECORDS_TEXT.toastTitle, award.name);
  }
}
