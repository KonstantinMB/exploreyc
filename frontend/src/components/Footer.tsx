import { Link } from 'react-router-dom';
import { Github } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { openSupport } from '../lib/support';
import { resetConsent } from '../lib/consent';
import { BuyMeCoffeeLogo } from './BuyMeCoffeeLogo';
import { ProductHuntBadge } from './ProductHuntBadge';
import { Brand } from './ui/Logo';

const groups = [
  { title: 'Explore', links: [['Database', '/database'], ['World', '/world'], ['Terminal', '/terminal'], ['Insights', '/analytics']] },
  { title: 'Developers', links: [['API docs', '/api-docs'], ['MCP setup', '/mcp'], ['Pricing', '/pricing'], ['Dashboard', '/dashboard']] },
  { title: 'Resources', links: [['Hiring', '/hiring'], ['Founders', '/founders'], ['Roadmap', '/roadmap'], ['Advertise', '/advertise']] },
];

export function Footer() {
  const { setContactFormOpen } = useApp();
  return (
    <footer className="border-t bg-background font-sans text-sm">
      <div className="container px-4">
        <div className="flex flex-col justify-between gap-6 py-9 md:flex-row">
          <div>
            <Link to="/" className="inline-flex" aria-label="ExploreYC home"><Brand size={28} /></Link>
            <p className="mt-2 max-w-[28ch] text-muted-foreground">Startup data for founders, developers and AI assistants.</p>
            <ProductHuntBadge compact className="mt-3" />
          </div>
          <nav aria-label="Footer" className="grid grid-cols-3 gap-3 text-[13px] sm:gap-16 sm:text-sm">
            {groups.map(({ title, links }) => (
              <div key={title}>
                <h2 className="mb-2 font-semibold">{title}</h2>
                {links.map(([label, path]) => (
                  <Link key={path} to={path} className="block py-1.5 text-muted-foreground hover:text-foreground">{label}</Link>
                ))}
              </div>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t py-5 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} ExploreYC · Independent of Y Combinator</span>
          <div className="flex flex-wrap items-center gap-5">
            <a href="https://github.com/KonstantinMB/exploreyc" target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-foreground"><Github className="size-3.5" /> GitHub</a>
            <button type="button" onClick={() => setContactFormOpen(true)} className="hover:text-foreground">Contact</button>
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <button type="button" onClick={resetConsent} className="hover:text-foreground">Cookie settings</button>
            <button type="button" onClick={() => openSupport('footer')}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--w-accent-ink)]">
              <BuyMeCoffeeLogo className="size-3.5" /> Buy me a coffee
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
