import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BarChart3, Wrench, BookOpen, Map as MapIcon, DollarSign, Share2, Briefcase,
  Mail, Database, Terminal, Menu, X, Moon, Sun, Search, LogOut, LayoutDashboard,
  Trophy, Earth, Plug, Code2, CreditCard, Megaphone, PanelTop,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useDevAuth } from '../contexts/DevAuthContext';
import { Avatar } from './ui/Avatar';
import { Brand } from './ui/Logo';

const groups = [
  {
    title: 'Explore',
    items: [
      { label: 'Database', icon: Database, path: '/database' },
      { label: 'World', icon: Earth, path: '/world' },
      { label: 'Insights', icon: BarChart3, path: '/analytics' },
      { label: 'Terminal', icon: Terminal, path: '/terminal' },
      { label: 'Hiring', icon: Briefcase, path: '/hiring' },
      { label: 'Funding', icon: DollarSign, path: '/funding' },
    ],
  },
  {
    title: 'Developers',
    items: [
      { label: 'API docs', icon: Code2, path: '/api-docs' },
      { label: 'MCP setup', icon: Plug, path: '/mcp' },
      { label: 'Pricing', icon: CreditCard, path: '/pricing' },
      { label: 'Advertise', icon: Megaphone, path: '/advertise' },
    ],
  },
  {
    title: 'More',
    items: [
      { label: 'Founder ranks', icon: Trophy, path: '/founders/leaderboard' },
      { label: 'Founders', icon: BookOpen, path: '/founders' },
      { label: 'Tools', icon: Wrench, path: '/tools' },
      { label: 'Roadmap', icon: MapIcon, path: '/roadmap' },
      ...(['1', 'true'].includes(import.meta.env.VITE_SHOW_SHARE_NAV)
        ? [{ label: 'Share', icon: Share2, path: '/share' }] : []),
    ],
  },
];

const control = 'inline-flex h-11 min-w-11 items-center justify-center rounded-md hover:bg-muted';
const itemClass = 'flex min-h-11 items-center justify-center gap-2 rounded-md border px-2 font-medium hover:bg-muted';

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const { darkMode, setDarkMode, setCommandPaletteOpen, setContactFormOpen } = useApp();
  const { user, logout } = useDevAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const terminal = pathname === '/terminal';

  // Release the dialog focus trap on resize to desktop.
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);

  return (
    <nav aria-label="Mobile" className="fixed inset-x-0 top-7 z-40 flex h-14 items-center justify-between border-b bg-background pl-4 pr-2 font-sans lg:hidden">
      <Link to="/" aria-label="ExploreYC home"><Brand size={28} /></Link>
      <div className="flex items-center">
        <Link to={terminal ? '/database' : '/terminal'} className={`${control} gap-1.5 sm:px-2`}
          aria-label={terminal ? 'Standard view' : 'Terminal'}>
          {terminal ? <PanelTop className="size-5" /> : <Terminal className="size-5 text-[var(--w-accent-ink)]" />}
          <span className="hidden sm:inline">{terminal ? 'Standard view' : 'Terminal'}</span>
        </Link>
        <button className={control} onClick={() => setCommandPaletteOpen(true)} aria-label="Search companies and commands">
          <Search className="size-5" />
        </button>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger className={control} aria-label="Menu"><Menu className="size-5" /></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Content aria-describedby={undefined}
              className="fixed inset-0 z-[1000] overflow-y-auto overscroll-contain bg-background font-sans text-sm">
              <div className="sticky top-0 flex h-14 items-center justify-between border-b bg-background pl-4 pr-2">
                <Dialog.Title className="sr-only">Navigation</Dialog.Title>
                <Link to="/" onClick={close} aria-label="ExploreYC home"><Brand size={28} /></Link>
                <div>
                  <button onClick={() => setDarkMode(!darkMode)} aria-label="Toggle theme" className={control}>
                    {darkMode ? <Sun className="size-5" /> : <Moon className="size-5" />}
                  </button>
                  <Dialog.Close className={control} aria-label="Close menu"><X className="size-5" /></Dialog.Close>
                </div>
              </div>
              <div className="mx-auto max-w-lg space-y-5 px-4 py-5">
                {groups.map(group => (
                  <section key={group.title}>
                    <h2 className="mb-1.5 px-2 text-sm font-semibold text-foreground">{group.title}</h2>
                    <div className="grid grid-cols-2 gap-1.5">
                      {group.items.map(({ label, icon: Icon, path }) => (
                        <NavLink key={path} to={path} end onClick={close}
                          className="flex min-h-11 items-center gap-2 rounded-md px-2 font-medium hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-[var(--w-accent-ink)]">
                          <Icon className="size-4 shrink-0" /> {label}
                        </NavLink>
                      ))}
                    </div>
                  </section>
                ))}
                {user ? (
                  <div className="flex items-center gap-2 border-t pt-4">
                    <Avatar src={user.avatar_url} name={user.company_name || user.email} size={32} />
                    <div className="min-w-0 flex-1 truncate">{user.company_name || user.email}</div>
                    <Link to="/dashboard" onClick={close} className={itemClass}><LayoutDashboard className="size-4" /> Dashboard</Link>
                    <button onClick={() => { close(); logout(); }} aria-label="Log out" className={control}><LogOut className="size-4" /></button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link to="/login" onClick={close} className={itemClass}>Log in</Link>
                    <Link to="/signup" onClick={close} className="flex min-h-11 items-center justify-center rounded-md bg-primary font-semibold text-neutral-950">Get API key</Link>
                  </div>
                )}
                <button onClick={() => { close(); setContactFormOpen(true); }} className={`${itemClass} w-full`}>
                  <Mail className="size-4" /> Contact
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </nav>
  );
}
