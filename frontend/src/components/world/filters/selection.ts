import type { GlobePin } from '../../../lib/worldApi'

/** An explicit empty or invalid selection must never silently open the whole database. */
export function parseCompanyIds(raw: string | null) {
  if (raw === null) return null
  return new Set(raw.split(',').map(s => s.trim()).filter(s => /^\d+$/.test(s))
    .map(Number).filter(n => Number.isSafeInteger(n) && n > 0))
}

/** A shared search contains only its organic matches. Promotions stay in the separate showcase. */
export function selectCompanies(pins: GlobePin[], ids: Set<number> | null) {
  if (ids === null) return pins
  const byId = new Map<number, GlobePin>()
  for (const pin of pins) {
    if (pin.kind === 'seed' && pin.company_id && ids.has(pin.company_id)) byId.set(pin.company_id, pin)
  }
  return Array.from(ids, id => byId.get(id)).filter((pin): pin is GlobePin => !!pin)
}
