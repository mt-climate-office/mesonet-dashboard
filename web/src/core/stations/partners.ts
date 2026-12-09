/**
 * Partner stations (kit 1.5.0 `MCO.partnerStations`): the four NDAWN stations that fill HydroMet cells.
 * The station maps draw them and the search finds them, but they are never in `$store.station.list`, so no
 * request, section or Recent entry ever sees their ids. Picking one shows the landing with NDAWN's links.
 */
import type { McoPartner } from '../../types/mco'
import type { Station } from '../api'

/** A catalog-shaped row for a partner station; `name` reads "Froid (NDAWN)". */
export type PartnerStation = Station & { partner: McoPartner }

/** The kit's partner rows as catalog rows, named with their network ("Froid (NDAWN)"). */
export function partnerStations(): PartnerStation[] {
  return MCO.partnerStations().map((p) => ({
    station: p.station,
    name: MCO.stationName(p),
    date_installed: p.date_installed,
    sub_network: p.sub_network,
    longitude: p.longitude,
    latitude: p.latitude,
    elevation: p.elevation,
    county: p.county,
    mesowest_id: null,
    gwic_id: null,
    nwsli_id: null,
    has_swp: false,
    funded: false,
    partner: p.partner,
  }))
}

/**
 * The stations a map or the search shows: the catalog, then the partners. Nothing until the catalog is in,
 * so the partners never appear alone while it loads or after it fails.
 */
export function withPartners(list: readonly Station[], partners: readonly PartnerStation[]): readonly Station[] {
  return list.length ? [...list, ...partners] : list
}

/** The partner row with id `id`, or undefined. */
export function partnerById(id: string | null | undefined, partners: readonly PartnerStation[]): PartnerStation | undefined {
  return id ? partners.find((p) => p.station === id) : undefined
}

/** The landing's note for a partner: "Froid (NDAWN) is run by NDAWN (NDSU), not the Mesonet. Its data is on NDAWN's website." */
export function partnerNote(p: PartnerStation): string {
  const { network, operator } = p.partner
  return `${p.name} is run by ${network} (${operator}), not the Mesonet. Its data is on ${network}’s website.`
}
