import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Moon, Sun, Search, Mail, Terminal, ChevronDown, Code2, Plug, Share2,
  LayoutDashboard, LogOut, PanelTop,
} from 'lucide-react';
import { FEATURES, FEATURE_GROUPS } from '../lib/features';
import { useApp } from '../contexts/AppContext';
import { useDevAuth } from '../contexts/DevAuthContext';
import { Avatar } from './ui/Avatar';
import { Brand } from './ui/Logo';

// Visible tabs; `wide` ones appear from xl up so the bar never crowds on laptops.
const primary: { path: string; label: string; wide?: boolean }[] = [
  { path: '/database', label: 'Database' },
  { path: '/world', label: 'World' },
  { path: '/compare', label: 'Compare' },
  { path: '/hiring', label: 'Hiring', wide: true },
  { path: '/analytics', label: 'Insights', wide: true },
  { path: '/mcp', label: 'MCP' },
  { path: '/pricing', label: 'Pricing' },
];

const showShare = ['1', 'true'].includes(import.meta.env.VITE_SHOW_SHARE_NAV);

const panel = 'absolute right-0 top-full mt-2 z-50 border border-border bg-popover rounded-lg shadow-xl p-1.5 max-h-[calc(100dvh-100px)] overflow-y-auto';
const row = 'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-foreground';
const iconButton = 'flex h-9 min-w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground';
const tab = 'flex h-9 items-center gap-1 rounded-md px-2.5 xl:px-3 font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground';

export function Navbar() {
  const { pathname } = useLocation();
  const { darkMode, setDarkMode, setCommandPaletteOpen, setContactFormOpen } = useApp();
  const { user, logout } = useDevAuth();
  const [menu, setMenu] = useState<null | 'more' | 'account'>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const dismiss = (event: Event) => {
      if (!panelRef.current?.contains(event.target as Node)) setMenu(null);
    };
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      panelRef.current?.querySelector('button')?.focus();
      setMenu(null);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', close);
    };
  }, [menu]);

  const inTerminal = pathname === '/terminal';
  const close = () => setMenu(null);
  return (
    <nav aria-label="Main" className="sticky top-0 z-40 hidden w-full border-b bg-background font-sans text-sm lg:block">
      <div className="container flex h-14 items-center justify-between gap-3 px-4">
        <Link to="/" aria-label="ExploreYC home"><Brand /></Link>
        <div className="flex items-center gap-0.5">
          {primary.map(({ path, label, wide }) => (
            <NavLink key={path} to={path} className={`${tab} ${wide ? 'hidden xl:flex' : ''}`}>{label}</NavLink>
          ))}
          <div className="relative" ref={menu === 'more' ? panelRef : null}>
            <button onClick={() => setMenu(menu === 'more' ? null : 'more')} aria-expanded={menu === 'more'}
              className={`${tab} ${menu === 'more' ? 'bg-muted text-foreground' : ''}`}>
              Explore <ChevronDown className={`size-3.5 transition-transform ${menu === 'more' ? 'rotate-180' : ''}`} />
            </button>
            {menu === 'more' && (
              <div className={`${panel} -right-40 w-[560px] p-3`}>
                <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                  {FEATURE_GROUPS.map((group) => (
                    <div key={group}>
                      <div className="px-2 pb-1 font-mono text-[11px] font-semibold text-muted-foreground">{group}</div>
                      {FEATURES.filter((f) => f.group === group).map(({ path, label, blurb, icon: Icon }) => (
                        <NavLink key={path} end to={path} onClick={close}
                          className="group flex items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted aria-[current=page]:bg-muted">
                          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-[#ff6600]/10 text-[var(--w-accent-ink)] group-hover:bg-[#ff6600] group-hover:text-black">
                            <Icon className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-foreground">{label}</span>
                            <span className="block text-xs leading-snug text-muted-foreground">{blurb}</span>
                          </span>
                        </NavLink>
                      ))}
                      {group === 'Company' && (
                        <button onClick={() => { close(); setContactFormOpen(true); }}
                          className="flex w-full items-start gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-muted">
                          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-[#ff6600]/10 text-[var(--w-accent-ink)]"><Mail className="size-4" /></span>
                          <span><span className="block text-sm font-medium">Contact</span><span className="block text-xs text-muted-foreground">Questions, data fixes, partnerships.</span></span>
                        </button>
                      )}
                      {group === 'Company' && showShare && (
                        <NavLink to="/share" onClick={close} className={row}><Share2 className="size-4" /> Share</NavLink>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1 xl:gap-2">
          <button onClick={() => setCommandPaletteOpen(true)} className={`${iconButton} gap-2 xl:px-2`}
            aria-label="Search companies and commands" title="Search (⌘K or Ctrl K)">
            <Search className="size-4" /><kbd className="hidden rounded border px-1 text-[11px] xl:block">⌘K</kbd>
          </button>
          <button onClick={() => setDarkMode(!darkMode)} className={iconButton} aria-label="Toggle theme">
            {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
          <Link to={inTerminal ? '/database' : '/terminal'}
            className="flex h-9 items-center gap-2 rounded-md border px-3 font-medium hover:bg-muted">
            {inTerminal ? <PanelTop className="size-4" /> : <Terminal className="size-4 text-[var(--w-accent-ink)]" />}
            {inTerminal ? 'Standard view' : 'Terminal'}
          </Link>
          {user ? (
            <div className="relative" ref={menu === 'account' ? panelRef : null}>
              <button onClick={() => setMenu(menu === 'account' ? null : 'account')}
                className={`${iconButton} gap-1 px-1`} aria-label="Account" aria-expanded={menu === 'account'}>
                <Avatar src={user.avatar_url} name={user.company_name || user.email} size={26} />
                <ChevronDown className="size-3.5" />
              </button>
              {menu === 'account' && (
                <div className={`${panel} w-60`}>
                  <div className="mb-1 border-b px-3 py-2">
                    <div className="truncate font-semibold">{user.company_name || 'Developer'}</div>
                    <div className="truncate text-xs text-muted-foreground">{user.email}</div>
                    <div className="mt-1 text-xs font-medium text-[var(--w-accent-ink)]">{user.plan_name || user.plan} plan</div>
                  </div>
                  <Link to="/dashboard" onClick={close} className={row}><LayoutDashboard className="size-4" /> Dashboard</Link>
                  <Link to="/api-docs" onClick={close} className={row}><Code2 className="size-4" /> API docs</Link>
                  <Link to="/mcp" onClick={close} className={row}><Plug className="size-4" /> MCP setup</Link>
                  <button onClick={() => { close(); logout(); }} className={`${row} w-full`}><LogOut className="size-4" /> Log out</button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/signup" className="flex h-9 items-center rounded-md bg-primary px-3 font-semibold text-neutral-950 hover:bg-[#ff8033]">
              Get API key
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
