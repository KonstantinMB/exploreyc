import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

/** Keep the 28px mobile offset shared with Layout and the mobile header. */
export function AnnouncementBanner() {
  const { pathname } = useLocation();
  const inTerminal = pathname === '/terminal';
  return (
    <Link
      to={inTerminal ? '/mcp' : '/terminal'}
      className="fixed inset-x-0 top-0 z-40 flex h-7 items-center justify-center gap-2 bg-[#18191b] px-2 font-sans text-xs font-medium text-white hover:bg-[#292a2d] lg:relative lg:z-auto"
    >
      <span className="font-mono text-[10px] tracking-wide text-[#ff914d]">
        {inTerminal ? 'MCP' : 'TERMINAL'}
      </span>
      {inTerminal ? 'Connect your AI assistant' : 'Monitor your startup watchlist'}
      <ArrowRight className="size-3" aria-hidden />
    </Link>
  );
}
