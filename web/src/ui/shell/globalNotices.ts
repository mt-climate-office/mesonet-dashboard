/**
 * `x-data="globalNotices"` at the top of `<main>`: drops a legacy `?state=`
 * param, rewrites `#satellite` to `#now`, and announces when `$store.station`
 * rewrites an NWSLI / mis-cased `?s=`. No banners: the retired dashboard they
 * linked to is gone (its address is this app since 2026-12-15).
 */
import Alpine from 'alpinejs'
import { withoutLegacyState } from '../../core/legacyLinks'
import { SATELLITE_HASH, stationResolvedMessage } from '../../core/notices'
import { component } from '../component'
import { announce } from './live'

export function globalNotices() {
  return component({
    init() {
      // Runs during Alpine.start(), after $store.url read the URL; it keeps
      // unknown keys, so `state` is removed here, directly.
      const search = withoutLegacyState(location.search)
      if (search !== location.search) {
        history.replaceState(history.state, '', `${location.pathname}${search}${location.hash}`)
      }

      // $store.url already routes #satellite to Now; make the address bar match.
      const checkSatellite = () => {
        if (location.hash !== SATELLITE_HASH) return
        history.replaceState(history.state, '', `${location.pathname}${location.search}#now`)
      }
      checkSatellite()
      window.addEventListener('hashchange', checkSatellite)

      // Settle once the catalog has loaded or failed: announce only if the
      // station store rewrote the page-load ?s= (never a later manual pick).
      const raw = Alpine.store('url').state.s
      let done = !raw
      Alpine.effect(() => {
        const status = Alpine.store('station').catalog?.status
        if (done || !status || status === 'loading') return
        done = true
        const msg = stationResolvedMessage(raw, Alpine.store('station').catalog?.data)
        if (msg) announce(msg)
      })
    },
  })
}
