import { useSyncExternalStore } from 'react'
import type { Company } from './api'
import { parseWatchlist, snapshot, WATCH_LIMIT, type Listing } from './terminalSignals'

const KEY = 'exploreyc.watchlist.v1'
const initialState = { items: [] as Listing[], saved: true }
let state = initialState
const listeners = new Set<() => void>()

function read() {
  try {
    state = { items: parseWatchlist(localStorage.getItem(KEY)), saved: true }
  } catch {
    state = { ...state, saved: false }
  }
}

if (typeof window !== 'undefined') {
  read()
  window.addEventListener('storage', e => {
    if (e.key !== KEY && e.key !== null) return
    read()
    listeners.forEach(fn => fn())
  })
}

function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function write(items: Listing[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items))
    state = { items, saved: true }
  } catch {
    state = { items, saved: false }
  }
  listeners.forEach(fn => fn())
}

function toggle(company: Company | Listing) {
  const { items } = state
  if (items.some(c => c.id === company.id)) write(items.filter(c => c.id !== company.id))
  else if (items.length < WATCH_LIMIT) write([...items, snapshot(company)])
}

// Preserve additions and removals from the database screen and other tabs.
export function updateWatchlist(rows: Listing[]) {
  const next = state.items.map(c => rows.find(row => row.id === c.id) ?? c)
  if (JSON.stringify(next) !== JSON.stringify(state.items)) write(next)
}

export function useWatchlist() {
  const { items, saved } = useSyncExternalStore(subscribe, () => state, () => initialState)
  return { items, saved, toggle, full: items.length >= WATCH_LIMIT, has: (id: number) => items.some(c => c.id === id) }
}
