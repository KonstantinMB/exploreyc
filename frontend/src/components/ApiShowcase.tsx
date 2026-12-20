import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { KeyRound, ArrowRight, Copy, Check, Zap } from 'lucide-react';

// Real ExploreYC public API surface (mirrors /api-docs).
const API_BASE = 'https://api.exploreyc.com/api/v1';

interface ApiExample {
  method: string;
  path: string;
  cmd: string;
  response: string[];
}

const EXAMPLES: ApiExample[] = [
  {
    method: 'GET',
    path: '/companies',
    cmd: `curl -H "Authorization: Bearer eyc_live_…" \\\n  "${API_BASE}/companies?source=yc&limit=2"`,
    response: [
      '{',
      '  "companies": [',
      '    { "id": 15231, "name": "Stripe",',
      '      "one_liner": "Payments infrastructure for the internet.",',
      '      "batch": "Summer 2009", "industry": "Fintech",',
      '      "status": "Active", "is_hiring": true },',
      '    { "id": 18442, "name": "Airbnb",',
      '      "batch": "Winter 2009", "industry": "Consumer" }',
      '  ],',
      '  "total": 6049,',
      '  "has_more": true',
      '}',
    ],
  },
  {
    method: 'GET',
    path: '/search',
    cmd: `curl -H "Authorization: Bearer eyc_live_…" \\\n  "${API_BASE}/search?q=fintech&limit=2"`,
    response: [
      '{',
      '  "companies": [',
      '    { "id": 15231, "name": "Stripe",',
      '      "industry": "Fintech", "batch": "Summer 2009" },',
      '    { "id": 20817, "name": "Brex",',
      '      "industry": "Fintech", "batch": "Winter 2017" }',
      '  ],',
      '  "total": 214,',
      '  "has_more": true',
      '}',
    ],
  },
  {
    method: 'GET',
    path: '/stats',
    cmd: `curl -H "Authorization: Bearer eyc_live_…" \\\n  "${API_BASE}/stats"`,
    response: [
      '{',
      '  "total_companies": 6049,',
      '  "hiring": 1530,',
      '  "top_industry": "B2B",',
      '  "top_country": "United States",',
      '  "batches": 50',
      '}',
    ],
  },
];

const ENDPOINT_CHIPS = [
  '/companies',
  '/search',
  '/stats',
  '/map',
  '/batches',
  '/industries',
  '/countries',
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

// Minimal JSON syntax highlighter → colored spans matching the platform palette.
function highlight(line: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const re = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+\.?\d*)|(true|false|null)|([{}[\],:])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(line))) {
    if (m.index > last) nodes.push(line.slice(last, m.index));
    if (m[1]) {
      const isKey = !!m[2];
      nodes.push(
        <span key={key++} className={isKey ? 'text-orange-400' : 'text-emerald-300'}>
          {m[1]}
        </span>
      );
      if (m[2]) nodes.push(<span key={key++} className="text-zinc-500">{m[2]}</span>);
    } else if (m[3]) {
      nodes.push(<span key={key++} className="text-zinc-200">{m[3]}</span>);
    } else if (m[4]) {
      nodes.push(<span key={key++} className="text-orange-300">{m[4]}</span>);
    } else if (m[5]) {
      nodes.push(<span key={key++} className="text-zinc-500">{m[5]}</span>);
    }
    last = re.lastIndex;
  }
  if (last < line.length) nodes.push(line.slice(last));
  return nodes;
}

type Phase = 'typing' | 'fetching' | 'responding' | 'hold';

export function ApiShowcase() {
  const reduced = usePrefersReducedMotion();
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState(0);
  const [lines, setLines] = useState(0);
  const [phase, setPhase] = useState<Phase>('typing');
  const [copied, setCopied] = useState(false);
  const timers = useRef<number[]>([]);

  const ex = EXAMPLES[idx];

  // Drive the typewriter → fetch → stream-response → hold state machine.
  useEffect(() => {
    if (reduced) {
      const t = window.setTimeout(() => setIdx((i) => (i + 1) % EXAMPLES.length), 6000);
      return () => window.clearTimeout(t);
    }

    let cancelled = false;
    const clearAll = () => timers.current.forEach((t) => window.clearTimeout(t));

    if (phase === 'typing') {
      if (typed < ex.cmd.length) {
        const t = window.setTimeout(() => !cancelled && setTyped((n) => n + 1), 16);
        timers.current.push(t);
      } else {
        const t = window.setTimeout(() => !cancelled && setPhase('fetching'), 450);
        timers.current.push(t);
      }
    } else if (phase === 'fetching') {
      const t = window.setTimeout(() => !cancelled && setPhase('responding'), 650);
      timers.current.push(t);
    } else if (phase === 'responding') {
      if (lines < ex.response.length) {
        const t = window.setTimeout(() => !cancelled && setLines((n) => n + 1), 80);
        timers.current.push(t);
      } else {
        const t = window.setTimeout(() => !cancelled && setPhase('hold'), 2800);
        timers.current.push(t);
      }
    } else if (phase === 'hold') {
      const t = window.setTimeout(() => {
        if (cancelled) return;
        setTyped(0);
        setLines(0);
        setPhase('typing');
        setIdx((i) => (i + 1) % EXAMPLES.length);
      }, 200);
      timers.current.push(t);
    }

    return () => {
      cancelled = true;
      clearAll();
    };
  }, [phase, typed, lines, idx, reduced, ex.cmd.length, ex.response.length]);

  const typedCmd = reduced ? ex.cmd : ex.cmd.slice(0, typed);
  const showResponse = phase === 'responding' || phase === 'hold' || reduced;
  const fetching = phase === 'fetching';

  const copyCmd = async () => {
    try {
      await navigator.clipboard.writeText(ex.cmd.replace('eyc_live_…', 'eyc_live_your_key'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked — no-op */
    }
  };

  // Three steps, three code lines. The prose that used to sit under each title
  // said the same thing the code line already says, one register louder.
  const steps = useMemo(
    () => [
      { n: '01', title: 'Grab a key', code: 'eyc_live_••••••••', to: '/signup' },
      { n: '02', title: 'Send it', code: 'Authorization: Bearer …', to: '/api-docs' },
      { n: '03', title: 'Get JSON', code: '200 OK · application/json', to: '/database' },
    ],
    []
  );

  return (
    <div className="relative font-sans">
      {/* Section heading */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
            YC data, one request away
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Query <code className="font-mono text-xs text-foreground">api.exploreyc.com/api/v1</code> with JSON over HTTPS.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 flex-shrink-0">
          <Link
            to="/signup"
            className="group inline-flex items-center gap-2 px-4 py-2.5 bg-[#ff6600] hover:bg-[#ff8030] text-black text-sm font-semibold transition-colors rounded-md"
          >
            <KeyRound className="h-4 w-4" />
            Get your API key
            <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
          <Link
            to="/api-docs"
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-border hover:bg-muted text-sm font-medium bg-background transition-colors rounded-md"
          >
            Read the docs
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-stretch">
        {/* Code showcase — clean dark code surface */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-3 relative flex flex-col overflow-hidden rounded-lg border border-border bg-[#111317] text-zinc-100"
        >
          {/* header bar */}
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/10">
            <span className="font-mono text-xs text-zinc-400 truncate">
              exploreyc — api — curl
            </span>
            <div className="ml-auto flex items-center gap-2.5">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {ex.method} {ex.path}
              </span>
              <button
                onClick={copyCmd}
                className="text-zinc-400 hover:text-white transition-colors"
                title="Copy request"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* code body */}
          <div className="flex-1 p-4 font-mono text-[12px] sm:text-[13px] leading-relaxed min-h-[292px]">
            {/* request */}
            <div className="text-zinc-100 whitespace-pre-wrap break-all">
              {typedCmd}
              {phase === 'typing' && !reduced && (
                <span className="inline-block w-[7px] h-[15px] -mb-0.5 bg-[#ff6600] animate-pulse" />
              )}
            </div>

            {/* fetching spinner */}
            {fetching && (
              <div className="mt-3 text-zinc-400 flex items-center gap-2">
                <span className="inline-block w-3 h-3 rounded-full border-2 border-[#ff6600]/40 border-t-[#ff6600] animate-spin" />
                fetching…
              </div>
            )}

            {/* response */}
            {showResponse && (
              <div className="mt-3">
                <div className="text-zinc-500 mb-1">200 OK · application/json</div>
                <pre className="whitespace-pre-wrap break-all text-zinc-200">
                  {ex.response.slice(0, reduced ? ex.response.length : lines).map((ln, i) => (
                    <motion.div
                      key={`${idx}-${i}`}
                      initial={reduced ? false : { opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.18 }}
                    >
                      {highlight(ln)}
                    </motion.div>
                  ))}
                </pre>
              </div>
            )}
          </div>

          {/* endpoint chips */}
          <div className="px-4 py-3 border-t border-white/10 flex flex-wrap gap-1.5">
            {ENDPOINT_CHIPS.map((chip) => (
              <Link
                key={chip}
                to="/api-docs"
                className="font-mono text-xs px-2 py-1 rounded-md border border-white/10 text-zinc-400 hover:text-orange-400 hover:border-orange-400/40 transition-colors"
              >
                {chip}
              </Link>
            ))}
          </div>
        </motion.div>

        {/* Connect steps */}
        <div className="lg:col-span-2 flex flex-col gap-3">
          {steps.map((s, i) => (
            <motion.div
              key={s.n}
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: 0.1 + i * 0.08 }}
              className="group relative flex-1 rounded-xl border border-border bg-card p-4 hover:border-foreground/30 transition-colors"
            >
              <Link to={s.to} className="flex h-full items-center gap-3">
                <span className="font-mono text-lg font-semibold text-[var(--w-accent-ink)] tabular-nums">
                  {s.n}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-sm tracking-tight">{s.title}</h3>
                  <code className="mt-1 block truncate rounded-md border border-border bg-muted/40 px-2.5 py-1 font-mono text-xs text-foreground">
                    {s.code}
                  </code>
                </div>
                <ArrowRight className="h-4 w-4 flex-shrink-0 text-muted-foreground/50 transition-all group-hover:translate-x-0.5 group-hover:text-[var(--w-accent-ink)]" />
              </Link>
            </motion.div>
          ))}
          <div className="rounded-xl border border-border bg-muted/20 p-3.5 flex items-center gap-2 text-xs text-muted-foreground">
            <Zap className="h-4 w-4 text-[var(--w-accent-ink)] flex-shrink-0" />
            <span>Free tier · rate-limited · no credit card</span>
          </div>
        </div>
      </div>
    </div>
  );
}
