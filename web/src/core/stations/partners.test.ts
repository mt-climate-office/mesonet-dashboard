import { describe, expect, it } from 'vitest'
import type { Station } from '../api'
import { isKnownStation, confirmedStation } from '../stations'
import { partnerById, partnerNote, partnerStations, withPartners } from './partners'

const catalog = [{ station: 'acebozem', name: 'Bozeman', sub_network: 'HydroMet' }] as Station[]

describe('partnerStations', () => {
  const rows = partnerStations()
  it('lists the four NDAWN stations as HydroMet, named with their network', () => {
    expect(rows.map((r) => r.station)).toEqual(['ndawn-dooley', 'ndawn-redstone', 'ndawn-dagmar', 'ndawn-froid'])
    expect(rows.every((r) => r.sub_network === 'HydroMet' && r.partner.network === 'NDAWN')).toBe(true)
    expect(rows.find((r) => r.station === 'ndawn-froid')?.name).toBe('Froid (NDAWN)')
    expect(rows.every((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude))).toBe(true)
  })
  it('never makes a station id the catalog confirms', () => {
    for (const r of rows) {
      expect(isKnownStation(r.station, catalog)).toBe(false)
      expect(confirmedStation(r.station, catalog, false)).toBeNull()
    }
  })
})

describe('withPartners', () => {
  const partners = partnerStations()
  it('appends the partners to a loaded catalog', () => {
    expect(withPartners(catalog, partners).map((s) => s.station)).toEqual(['acebozem', ...partners.map((p) => p.station)])
  })
  it('shows nothing while the catalog is empty', () => {
    expect(withPartners([], partners)).toEqual([])
  })
})

describe('partnerById and partnerNote', () => {
  const partners = partnerStations()
  it('finds a partner by id only', () => {
    expect(partnerById('ndawn-froid', partners)?.name).toBe('Froid (NDAWN)')
    expect(partnerById('acebozem', partners)).toBeUndefined()
    expect(partnerById(null, partners)).toBeUndefined()
  })
  it('says whose station it is', () => {
    expect(partnerNote(partnerById('ndawn-froid', partners)!)).toBe(
      'Froid (NDAWN) is run by NDAWN (NDSU), not the Mesonet. Its data is on NDAWN’s website.',
    )
  })
})
