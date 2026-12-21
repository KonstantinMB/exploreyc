import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { ArrowUpRight, Check, Copy } from 'lucide-react'
import { track } from '@vercel/analytics'
import { ProductHuntBadge } from '../components/ProductHuntBadge'
import {
  ChatGptLogo,
  ClaudeLogo,
  CursorLogo,
  McpLogo,
  VsCodeLogo,
} from '../components/ui/AiClientLogos'

const server = 'https://api.exploreyc.com/mcp'

const clients = {
  Claude: {
    Icon: ClaudeLogo,
    instructions:
      'Open Settings → Connectors. Add a custom connector, name it ExploreYC and paste the server address. Connect, then enable it in your chat.',
    snippet: server,
    snippetLabel: 'Connector URL',
    docs: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
  },
  ChatGPT: {
    Icon: ChatGptLogo,
    instructions:
      'On ChatGPT web, open Settings → Apps. In an eligible workspace, enable developer mode and create a custom app. Enter the server address, choose no authentication and review the tools. Your admin may need to enable access.',
    snippet: server,
    snippetLabel: 'MCP server URL',
    docs: 'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt',
  },
  Cursor: {
    Icon: CursorLogo,
    instructions:
      'Add ExploreYC to ~/.cursor/mcp.json (or project .cursor/mcp.json) so Cursor Agent can search startups, compare teams, and map competitors while you code.',
    snippet: JSON.stringify(
      {
        mcpServers: {
          exploreyc: {
            url: server,
          },
        },
      },
      null,
      2
    ),
    snippetLabel: '~/.cursor/mcp.json',
    docs: 'https://docs.cursor.com/context/model-context-protocol',
  },
  'VS Code': {
    Icon: VsCodeLogo,
    instructions:
      'Add ExploreYC to .vscode/mcp.json (or User MCP settings) in VS Code to enable all 11 startup intelligence tools inside Copilot Chat.',
    snippet: JSON.stringify(
      {
        servers: {
          exploreyc: {
            type: 'http',
            url: server,
          },
        },
      },
      null,
      2
    ),
    snippetLabel: '.vscode/mcp.json',
    docs: 'https://code.visualstudio.com/docs/copilot/chat/mcp-servers',
  },
} as const

const tools: [string, string][] = [
  ['search', 'Look up public company records by keyword.'],
  ['fetch', 'Retrieve a single company record by ID.'],
  ['search_companies', 'Filter by source, batch, country, industry, and hiring status.'],
  ['get_company', 'Fetch full profile details, funding history, and links for a company.'],
  ['find_competitors', 'Find semantically similar startups and competing products.'],
  ['search_founders', 'Search and filter Y Combinator founders across companies and batches.'],
  ['get_hiring_companies', 'List startups actively hiring with open role counts.'],
  ['get_batch_insights', 'Summarize a Y Combinator batch by size, industries, and hiring rate.'],
  ['compare_companies', 'Compare selected companies side by side.'],
  ['get_market_landscape', 'Analyze market crowding, top categories, and batch trends for a space.'],
  ['explore_map', 'Open a selection of companies in ExploreYC World.'],
]

function CopyButton({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setStatus('Copied')
      track('mcp_copy', { label })
    } catch {
      setStatus('Select text to copy')
    }
    setTimeout(() => setStatus(''), 2500)
  }
  return (
    <button
      onClick={copy}
      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-current/20 px-3 text-xs font-medium hover:bg-muted/20"
    >
      {status === 'Copied' ? <Check size={15} /> : <Copy size={15} />}
      <span aria-live="polite">{status || label}</span>
    </button>
  )
}

export default function McpPage() {
  const [client, setClient] = useState<keyof typeof clients>('Claude')
  const active = clients[client]

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 font-sans sm:py-16">
      <Helmet>
        <title>ExploreYC MCP for Claude, ChatGPT and Cursor</title>
        <link rel="canonical" href="https://exploreyc.com/mcp" />
      </Helmet>

      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1">
          <ClaudeLogo size={15} /> Claude
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1">
          <ChatGptLogo size={15} /> ChatGPT
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1">
          <CursorLogo size={15} /> Cursor
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1">
          <VsCodeLogo size={15} /> VS Code
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 font-mono text-xs">
          <McpLogo size={14} /> MCP
        </span>
        <ProductHuntBadge compact className="ml-auto" />
      </div>

      <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
        Research startups in
        <br />
        Claude and ChatGPT.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        Connect your AI assistant to ExploreYC over Model Context Protocol. Search 60,000+ startups,
        find competitors, compare teams, and open results on the map — free, with no API key.
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <div className="rounded-xl bg-[#141619] p-5 text-zinc-50 sm:p-7">
            <div className="flex items-center justify-between gap-2 font-mono text-xs text-zinc-300">
              <span>Server address</span>
              <span className="text-orange-400">Read only</span>
            </div>
            <div className="my-5 flex flex-wrap items-center justify-between gap-3">
              <code className="break-all text-sm sm:text-lg">{server}</code>
              <CopyButton value={server} label="Copy URL" />
            </div>
            <p className="border-t border-zinc-700 pt-4 font-mono text-xs text-zinc-300">
              Streamable HTTP · 12 tools · Public data · No API key needed
            </p>
            <p className="mt-2 font-mono text-[11px] text-zinc-400">
              Free to use. For your own quota and usage stats, add <span className="text-orange-300">?key=YOUR_KEY</span> to the URL
              and calls use your <Link to="/pricing" className="underline underline-offset-2 hover:text-white">plan&apos;s quota</Link>.
            </p>
          </div>

          <div className="mt-7 flex flex-wrap gap-2">
            {(Object.keys(clients) as (keyof typeof clients)[]).map((name) => {
              const Icon = clients[name].Icon
              return (
                <button
                  key={name}
                  onClick={() => setClient(name)}
                  aria-pressed={name === client}
                  className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted/40 aria-pressed:border-orange-500 aria-pressed:bg-orange-500/10"
                >
                  <Icon size={16} />
                  {name}
                </button>
              )
            })}
          </div>
          <p className="my-4 leading-relaxed">{active.instructions}</p>

          {active.snippet !== server && (
            <div className="my-4 overflow-hidden rounded-lg border border-border bg-[#141619] text-zinc-100">
              <div className="flex items-center justify-between border-b border-zinc-800 px-3.5 py-2 font-mono text-xs text-zinc-400">
                <span>{active.snippetLabel}</span>
                <CopyButton value={active.snippet} label="Copy config" />
              </div>
              <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
                <code>{active.snippet}</code>
              </pre>
            </div>
          )}

          <a
            className="inline-flex items-center gap-1 text-sm underline underline-offset-4"
            href={active.docs}
            target="_blank"
            rel="noopener noreferrer"
          >
            {client} setup guide <ArrowUpRight size={15} />
          </a>
          <p className="mt-5 text-sm text-muted-foreground">
            Public requests are rate limited. Send only public search terms. For programmatic access,
            see the{' '}
            <Link className="underline" to="/api-docs">
              REST API
            </Link>
            .
          </p>
        </section>

        <section className="rounded-xl border border-border p-6">
          <h2 className="text-xl font-semibold">Try a research question</h2>
          {[
            'Find fintech startups in the United Kingdom that are hiring. Include links to their profiles.',
            'Compare the first three companies in those results by team size and location. Flag missing data.',
            'Open those companies in ExploreYC World. Tell me which have map coordinates.',
          ].map((prompt, i) => (
            <div key={prompt} className="mt-5 border-t border-border pt-4">
              <p className="mb-3 text-sm leading-relaxed">{prompt}</p>
              <CopyButton value={prompt} label={'Copy prompt ' + (i + 1)} />
            </div>
          ))}
        </section>
      </div>

      <div className="mb-4 mt-12 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-semibold">Available tools ({tools.length})</h2>
        <p className="text-sm text-muted-foreground">
          Organic MCP search and comparison results are never influenced by paid placements.
        </p>
      </div>
      <dl>
        {tools.map(([name, description]) => (
          <div
            key={name}
            className="grid gap-1 border-t border-border py-4 text-sm sm:grid-cols-[14rem_1fr]"
          >
            <dt className="font-mono font-medium">{name}</dt>
            <dd className="text-muted-foreground">{description}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
