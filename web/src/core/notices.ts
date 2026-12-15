/**
 * The live-region line for a resolved NWSLI / mis-cased `?s=` (ui/shell/globalNotices.ts),
 * and the `#satellite` hash the shell rewrites to `#now`.
 */
import type { Station } from './api'
import { resolveStationId } from './stations'

export const SATELLITE_HASH = '#satellite'

/**
 * Live-region line for the page-load `?s=<raw>` once the catalog is in: set
 * only when `$store.station` rewrites it to a different catalog id (NWSLI or
 * case mismatch). An exact id, an unknown id or no catalog → null.
 */
export function stationResolvedMessage(
  raw: string | null,
  stations: readonly Pick<Station, 'station' | 'name' | 'nwsli_id'>[] | undefined,
): string | null {
  if (!raw || !stations) return null
  const id = resolveStationId(raw, stations)
  if (!id || id === raw) return null
  const row = stations.find((s) => s.station === id)
  return `Station ${raw.trim()} opened as ${row?.name ?? id} (${id}).`
}
