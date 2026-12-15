/**
 * Legacy share links. The retired Dash dashboard saved layouts server-side and
 * shared them as `?state=<hash>`; nothing can resolve that hash now, so the app
 * drops the param and keeps the rest (the station, at least).
 */

export const LEGACY_STATE_PARAM = 'state'

/**
 * `search` without the `state` param, other params byte-for-byte as they
 * were (so literal commas and `+` survive). Returns `?…` or ''.
 */
export function withoutLegacyState(search: string): string {
  const kept = search
    .replace(/^\?/, '')
    .split('&')
    .filter((pair) => {
      if (!pair) return false
      const key = pair.split('=')[0].replace(/\+/g, ' ')
      try {
        return decodeURIComponent(key) !== LEGACY_STATE_PARAM
      } catch {
        return true
      }
    })
  return kept.length ? `?${kept.join('&')}` : ''
}
