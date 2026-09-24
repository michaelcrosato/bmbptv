// Catalogue rows for drawing: a room's look (theme, colour, short name) from the data rooms, or from the plug-in
// rooms' registry when the app hands one to the renderer.
import {DATA_ROOMS, type RoomEntry} from '../../content/content-api.ts';
import type {RoomId, RoomRegistry} from '../../sim/sim-api.ts';

export class RoomLookup {
  private readonly rooms: RoomRegistry | null;
  constructor(rooms: RoomRegistry | null) { this.rooms = rooms; }

  entry(id: RoomId): RoomEntry | null {
    const data = DATA_ROOMS.find(r => r.id === id);
    if (data) return data;
    const plugin = this.rooms?.get(id);
    if (plugin) return plugin.entry;
    for (const r of this.rooms?.all() ?? []) if (r.secretRoom?.id === id) return r.secretRoom;
    return null;
  }

  short(id: RoomId): string { return this.entry(id)?.short ?? id.toUpperCase(); }
  name(id: RoomId): string { return this.entry(id)?.name ?? id.toUpperCase(); }

  // Starting perks are off in themed rooms and in their secret rooms.
  perksOff(id: RoomId): boolean {
    const own = this.rooms?.get(id);
    if (own) return own.flags.perksOff;
    const parent = this.entry(id)?.parent;
    return parent ? this.rooms?.get(parent)?.flags.perksOff ?? false : false;
  }
}
