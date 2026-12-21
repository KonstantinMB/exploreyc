import { useState, useEffect, useRef } from 'react';
import { BrandLoader } from './ui/BrandLoader';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Search, BarChart3, Earth, Building2, Lightbulb, Sparkles, Home, Wrench, Code2,
  BookOpen, Briefcase, Database, Terminal, Plug, Megaphone, CreditCard, Download,
  Trophy, HandCoins, X, type LucideIcon,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiClient } from '../lib/api';
import { getSecondMostRecentBatch, batchToShortFormat } from '../lib/batchUtils';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

type Shortcut = [string, string, string, LucideIcon];

const shortcuts: Shortcut[] = [
  ['/database', 'Database', 'Search startup profiles', Database],
  ['/terminal', 'Terminal', 'Watchlist and company changes', Terminal],
  ['/world', 'World', 'Explore the startup map or add a plot', Earth],
  ['/mcp', 'MCP setup', 'Connect Claude or ChatGPT', Plug],
  ['/api-docs', 'API reference', 'Developer documentation', Code2],
  ['/analytics', 'Insights', 'Analytics, charts and metrics', BarChart3],
  ['/pricing', 'Pricing', 'Compare plans', CreditCard],
  ['/advertise', 'Advertise', 'Sponsor ExploreYC', Megaphone],
  ['/database?export=open', 'Database export', 'Download CSV or JSON', Download],
  ['/hiring', 'Hiring board', 'Browse open jobs', Briefcase],
  ['/funding', 'Funding', 'Explore investment rounds', HandCoins],
  ['/analytics/batches', 'All batches', 'Compare batch trends', Sparkles],
  ['/founders/leaderboard', 'Founder leaderboard', 'Explore rankings', Trophy],
  ['/founders', 'Founders', 'Paul Graham essays and YC updates', BookOpen],
  ['/tools', 'Tools', 'Founder tools and utilities', Wrench],
  ['/validator', 'Validate startup idea', 'Check for similar startups', Lightbulb],
  ['/', 'Home', 'Back to ExploreYC', Home],
];

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[1100] bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-3 top-[8dvh] z-[1101] mx-auto max-w-xl overflow-hidden rounded-xl border bg-background font-sans shadow-2xl sm:top-[15dvh]" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Search companies and commands</Dialog.Title>
          <SearchPanel onClose={onClose} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SearchPanel({ onClose }: Pick<CommandPaletteProps, 'onClose'>) {
  const { setSelectedCompany, stats } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const term = query.trim().toLowerCase();
  const search = term.length >= 2;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(term), 220);
    return () => window.clearTimeout(timer);
  }, [term]);

  // World and developer routes skip the bootstrap dataset. Search the full
  // directory instead of limiting results to the cached geographic subset.
  const result = useQuery({
    queryKey: ['palette', debounced],
    queryFn: () => apiClient.getCompanies({ search: debounced, source: 'all', merged: true, limit: 8 })
      .then(response => response.data.companies),
    enabled: search && debounced === term,
    staleTime: 60_000,
    retry: false,
  });
  const ready = search && debounced === term;
  const loading = search && (!ready || result.isLoading);
  const wrapped = getSecondMostRecentBatch(stats?.by_batch);
  const actions = [...shortcuts];
  if (wrapped) actions.push([`/batch/${batchToShortFormat(wrapped.name)}/wrapped`, 'Batch wrapped', wrapped.name, Sparkles]);
  const items = [
    ...actions.filter(([, label, detail]) => (label + ' ' + detail).toLowerCase().includes(term))
      .map(([path, label, detail, Icon]) => ({
        id: path, label, detail, Icon, run: () => { onClose(); navigate(path); },
      })),
    ...(ready ? result.data ?? [] : []).map(company => ({
      id: String(company.id), label: company.name, detail: company.one_liner, Icon: Building2,
      run: () => { onClose(); setSelectedCompany(company); },
    })),
  ];

  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: 'nearest' });
  }, [index, term, items.length]);

  return (
    <>
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <Search className="size-5 shrink-0 text-muted-foreground" />
        <input
          role="combobox" aria-expanded="true" aria-controls="command-results" aria-autocomplete="list"
          aria-activedescendant={items[index] ? `command-${index}` : undefined}
          aria-label="Search companies and commands" placeholder="Search companies or commands"
          className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          value={query} onChange={event => { setQuery(event.target.value); setIndex(0); }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || !items.length) return;
            if (event.key === 'Enter') { event.preventDefault(); items[index]?.run(); }
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setIndex((index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
            }
          }}
        />
        <Dialog.Close aria-label="Close search" className="flex size-9 items-center justify-center rounded-md hover:bg-muted"><X className="size-4" /></Dialog.Close>
      </div>
      <div role="listbox" aria-label="Results" id="command-results" ref={list} className="max-h-[min(48dvh,400px)] overflow-y-auto p-1.5">
        {items.map(({ id, Icon, label, detail, run }, i) => (
          <button key={id} role="option" aria-selected={index === i} id={`command-${i}`} tabIndex={-1}
            onClick={run} onPointerMove={() => setIndex(i)}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left aria-selected:bg-muted">
            <Icon className="size-4 shrink-0 text-[var(--w-accent-ink)]" />
            <span className="min-w-0">
              <span className="block truncate font-medium">{label}</span>
              <span className="block truncate text-xs text-muted-foreground">{detail}</span>
            </span>
          </button>
        ))}
      </div>
      <div role="status" className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        {loading ? <BrandLoader compact label="Searching companies" /> : ready && result.isError ? 'Company search unavailable. Try again.'
          : !items.length ? search ? 'No matches found.' : 'Enter two or more letters to search companies.'
          : '↑ ↓ Navigate · Enter to open · Esc to close'}
      </div>
    </>
  );
}
