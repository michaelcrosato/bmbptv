// Which device drives which player in a same-screen show (plan 6.2): the keyboard and mouse (with touch) as one
// player, each controller by its index. The seats are fixed when the show starts. A seated controller that is
// unplugged leaves its seat waiting, its player standing still, until that controller is back (the browser usually
// gives it its old index) or a controller with no seat presses Cross and takes it over.
export type SeatDevice = 'keys' | number;

export class SeatPads {
  private readonly devices: SeatDevice[];

  constructor(devices: readonly SeatDevice[]) { this.devices = [...devices]; }

  devicesNow(): readonly SeatDevice[] { return this.devices; }
  deviceOf(pid: number): SeatDevice | undefined { return this.devices[pid]; }
  // The player a controller drives, or -1 (not seated).
  pidOf(pad: number): number { return this.devices.indexOf(pad); }
  // The keyboard player's seat, or -1.
  keys(): number { return this.devices.indexOf('keys'); }

  // Seats whose controller is not connected now.
  lost(connected: readonly number[]): number[] {
    return this.devices.flatMap((d, pid) => (d !== 'keys' && !connected.includes(d) ? [pid] : []));
  }

  // A controller with no seat takes over the first seat whose controller is gone. Returns that seat, or -1.
  claim(pad: number, connected: readonly number[]): number {
    if (this.pidOf(pad) >= 0) return -1;
    const pid = this.lost(connected)[0];
    if (pid === undefined) return -1;
    this.devices[pid] = pad;
    return pid;
  }
}
