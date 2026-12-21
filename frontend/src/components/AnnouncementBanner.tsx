import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { getActiveAcceleratorPromos } from '../lib/accelerators';
import { PH_LAUNCH, productHuntLaunchState } from '../lib/productHuntLaunch';

interface BannerItem {
  tag: string;
  text: string;
  to?: string;
  href?: string;
}

/** Keep the 28px mobile offset shared with Layout and the mobile header. */
export function AnnouncementBanner() {
  const { pathname } = useLocation();
  const inTerminal = pathname === '/terminal';

  const items = useMemo<BannerItem[]>(() => {
    // Launch day owns the bar: no rotation away from it.
    if (productHuntLaunchState() === 'live') {
      return [{ tag: 'PRODUCT HUNT', text: "We're live on Product Hunt today · come say hi", href: PH_LAUNCH.url }];
    }
    const promos = getActiveAcceleratorPromos();
    const yc = promos[0];
    const vc20 = promos[1];
    const a16z = promos[2];

    return [
      {
        tag: yc.shortTag,
        text: `Applications open · ${yc.statusLabel}`,
        href: yc.url,
      },
      {
        tag: vc20.shortTag,
        text: `${vc20.terms} for young European founders · ${vc20.statusLabel}`,
        href: vc20.url,
      },
      {
        tag: a16z.shortTag,
        text: `${a16z.terms} early-stage cohorts · ${a16z.statusLabel}`,
        href: a16z.url,
      },
      {
        tag: inTerminal ? 'MCP' : 'TERMINAL',
        text: inTerminal ? 'Connect your AI assistant via MCP' : 'Monitor your startup watchlist live',
        to: inTerminal ? '/mcp' : '/terminal',
      },
    ];
  }, [inTerminal]);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [items.length]);

  const current = items[index % items.length];
  const barClass =
    'fixed inset-x-0 top-0 z-40 flex h-7 items-center justify-center gap-2 bg-[#18191b] px-2 font-sans text-xs font-medium text-white hover:bg-[#292a2d] lg:relative lg:z-auto';

  if (current.href) {
    return (
      <a
        href={current.href}
        target="_blank"
        rel="noopener noreferrer"
        className={barClass}
      >
        <span className="shrink-0 font-mono text-[10px] tracking-wide text-[#ff914d]">
          {current.tag}
        </span>
        <span className="truncate">{current.text}</span>
        <ArrowUpRight className="size-3 shrink-0" aria-hidden />
      </a>
    );
  }

  return (
    <Link to={current.to || '/terminal'} className={barClass}>
      <span className="shrink-0 font-mono text-[10px] tracking-wide text-[#ff914d]">
        {current.tag}
      </span>
      <span className="truncate">{current.text}</span>
      <ArrowRight className="size-3 shrink-0" aria-hidden />
    </Link>
  );
}
