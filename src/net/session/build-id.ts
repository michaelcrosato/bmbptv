// The version check: host and guests must run the same simulation and prediction code. The build defines
// __BMBP_BUILD__ as a hash of every file those use (vite.config.ts), so nobody has to remember to bump a number.
// Without it (unit tests, a build that does not set it) the id falls back to the protocol version and the tuning
// declarations the app passes in.
import {hashValue} from '../../core/core-api.ts';
import {MESSAGES} from '../protocol/net-messages.ts';

declare const __BMBP_BUILD__: string | undefined;

export const PROTOCOL_VERSION = 'bmbp2-net-1';

export function buildId(extra: unknown = null): string {
  const built = typeof __BMBP_BUILD__ === 'string' ? __BMBP_BUILD__ : '';
  return `${PROTOCOL_VERSION}-${hashValue([built, Object.keys(MESSAGES), built ? null : extra]).slice(0, 12)}`;
}
