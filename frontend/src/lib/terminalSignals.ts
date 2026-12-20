import type { Company } from './api'

export const WATCH_LIMIT = 12

// Store only the public fields shown in the monitor, never full API responses.
export function snapshot(c: Pick<Company, 'id' | 'slug' | 'name' | 'source' | 'batch' | 'country' | 'all_locations' | 'industry' | 'one_liner' | 'small_logo_thumb_url' | 'status' | 'team_size' | 'funding_total_usd' | 'updated_at'> & { is_hiring: boolean | null }) {
  return {
    id: c.id, slug: c.slug, name: c.name, source: c.source, batch: c.batch,
    country: c.country, all_locations: c.all_locations, industry: c.industry,
    one_liner: c.one_liner, small_logo_thumb_url: c.small_logo_thumb_url,
    status: c.status, is_hiring: c.is_hiring == null ? null : Boolean(c.is_hiring),
    team_size: c.team_size, funding_total_usd: c.funding_total_usd, updated_at: c.updated_at,
  }
}

export type Listing = ReturnType<typeof snapshot>

export const compactUSD = new Intl.NumberFormat('en-US', {
  currency: 'USD', style: 'currency', notation: 'compact', maximumFractionDigits: 2,
})

const exactUSD = new Intl.NumberFormat('en-US', {
  currency: 'USD', style: 'currency', maximumFractionDigits: 2,
})

export function changes(previous: Listing, now: Listing): string[] {
  if (previous.id !== now.id) return []
  const result: string[] = []
  if (previous.status !== now.status) result.push(`Status: ${previous.status || '—'} → ${now.status || '—'}`)
  if (previous.is_hiring !== now.is_hiring) {
    result.push(now.is_hiring == null ? 'Hiring data unavailable' : now.is_hiring ? 'Now marked hiring' : 'No longer marked hiring')
  }
  if (previous.team_size !== now.team_size) result.push(`Team: ${previous.team_size ?? '—'} → ${now.team_size ?? '—'}`)
  if (previous.funding_total_usd !== now.funding_total_usd) {
    const format = (n?: number) => n == null ? '—' : exactUSD.format(n)
    result.push(`Funding: ${format(previous.funding_total_usd)} → ${format(now.funding_total_usd)}`)
  }
  return result
}

export function parseWatchlist(raw: string | null): Listing[] {
  if (!raw) return []
  try {
    const rows: unknown = JSON.parse(raw)
    if (!Array.isArray(rows)) return []
    const valid = new Map<number, Listing>()
    for (const row of rows) {
      if (valid.size >= WATCH_LIMIT) break
      if (!row || !Number.isSafeInteger(row.id) || row.id < 1 || typeof row.name !== 'string') continue
      const item = snapshot(row)
      if (Object.values(item).every(v => v == null || ['string', 'number', 'boolean'].includes(typeof v))
          && (!item.small_logo_thumb_url || typeof item.small_logo_thumb_url === 'string')) valid.set(item.id, item)
    }
    return [...valid.values()]
  } catch {
    return []
  }
}

export interface TerminalChangeItem {
  id: string
  companyId?: number
  name: string
  slug?: string
  kind: 'hiring' | 'funding' | 'team' | 'new' | 'update'
  tag: string
  summary: string
  at?: string
}

function classifyChange(rawType: string): { kind: TerminalChangeItem['kind']; tag: string } {
  const lower = rawType.toLowerCase()
  if (lower.includes('hiring')) return { kind: 'hiring', tag: 'HIRING' }
  if (lower.includes('fund') || lower.includes('valuation')) return { kind: 'funding', tag: 'FUNDING' }
  if (lower.includes('team') || lower.includes('employee')) return { kind: 'team', tag: 'TEAM' }
  if (lower.includes('new') || lower.includes('add') || lower.includes('creat')) return { kind: 'new', tag: 'NEW' }
  return { kind: 'update', tag: 'UPDATE' }
}

function stringifyVal(val: unknown): string {
  if (val == null || val === '') return '—'
  if (typeof val === 'boolean') return val ? 'Yes' : 'No'
  if (typeof val === 'number') return val.toLocaleString('en-US')
  return String(val)
}

export function normalizeTerminalChanges(raw: unknown): TerminalChangeItem[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? ((raw as Record<string, unknown>).changes ??
        (raw as Record<string, unknown>).items ??
        (raw as Record<string, unknown>).events ??
        [])
      : []

  if (!Array.isArray(list)) return []

  return list.flatMap((entry, index): TerminalChangeItem[] => {
    if (!entry || typeof entry !== 'object') return []
    const r = entry as Record<string, unknown>
    const companyId = typeof r.company_id === 'number'
      ? r.company_id
      : typeof r.id === 'number'
        ? r.id
        : undefined
    const name = typeof r.company_name === 'string' && r.company_name.trim()
      ? r.company_name.trim()
      : typeof r.name === 'string' && r.name.trim()
        ? r.name.trim()
        : 'Startup'
    const slug = typeof r.slug === 'string'
      ? r.slug
      : typeof r.company_slug === 'string'
        ? r.company_slug
        : undefined
    const rawKind = String(r.change_type ?? r.type ?? r.field ?? r.kind ?? '')
    const { kind, tag } = classifyChange(rawKind)

    let summary = ''
    for (const k of ['summary', 'message', 'description', 'text', 'detail'] as const) {
      if (typeof r[k] === 'string' && (r[k] as string).trim()) {
        summary = (r[k] as string).trim()
        break
      }
    }
    if (!summary) {
      if (kind === 'new') {
        summary = 'Added to dataset'
      } else if (typeof r.field === 'string' && r.field.trim()) {
        summary = `${r.field}: ${stringifyVal(r.old_value)} → ${stringifyVal(r.new_value)}`
      } else {
        summary = 'Record updated'
      }
    }

    const at = typeof r.detected_at === 'string'
      ? r.detected_at
      : typeof r.created_at === 'string'
        ? r.created_at
        : typeof r.changed_at === 'string'
          ? r.changed_at
          : typeof r.at === 'string'
            ? r.at
            : undefined

    const rowKey = String(r.id ?? `${companyId ?? 'c'}-${rawKind}-${at ?? index}`)
    return [{ id: rowKey, companyId, name, slug, kind, tag, summary, at }]
  })
}
