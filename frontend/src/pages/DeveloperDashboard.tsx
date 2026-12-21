import { useEffect, useState, type ChangeEvent } from 'react'
import { Navigate, Link, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { AxiosError } from 'axios'
import {
  KeyRound, Copy, Check, Trash2, Plus, LogOut, Loader2, BookOpen, AlertCircle, Activity, Camera,
  CreditCard, Zap, Plug,
} from 'lucide-react'
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { Avatar } from '../components/ui/Avatar'
import { ClaudeLogo, CursorLogo } from '../components/ui/AiClientLogos'
import { useDevAuth } from '../contexts/DevAuthContext'
import { apiClient, type DevMe, type CreatedApiKey, type UsageStats, type PlanInfo } from '../lib/api'

/** Resize an uploaded image to a small square jpeg data URL (avoids file storage). */
function resizeToDataUrl(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => {
      const img = new Image()
      img.onerror = reject
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('no canvas'))
        const scale = Math.max(size / img.width, size / img.height)
        const w = img.width * scale
        const h = img.height * scale
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-[var(--w-accent-ink)] transition-colors"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

export function DeveloperDashboard() {
  const { user, loading, logout, refresh } = useDevAuth()
  const queryClient = useQueryClient()
  const [newKey, setNewKey] = useState<CreatedApiKey | null>(null)
  const [keyName, setKeyName] = useState('')
  const [company, setCompany] = useState<string | null>(null)
  const [avatarError, setAvatarError] = useState('')

  const { data: me, isLoading } = useQuery<DevMe>({
    queryKey: ['dev-me'],
    queryFn: () => apiClient.devMe().then((r) => r.data),
    enabled: !!user,
  })

  const { data: usageStats } = useQuery<UsageStats>({
    queryKey: ['dev-usage'],
    queryFn: () => apiClient.devUsage(7).then((r) => r.data),
    enabled: !!user,
  })

  const { data: plansData } = useQuery<{ plans: PlanInfo[] }>({
    queryKey: ['dev-plans'],
    queryFn: () => apiClient.getDevPlans().then((r) => r.data),
    staleTime: 5 * 60_000,
  })

  const [billingError, setBillingError] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const billingResult = searchParams.get('billing') // 'success' | 'cancelled' | null

  // After Stripe redirects back, the webhook may land a beat later — refetch once.
  useEffect(() => {
    if (billingResult === 'success') {
      const t = setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['dev-me'] })
        refresh()
      }, 1500)
      return () => clearTimeout(t)
    }
  }, [billingResult]) // eslint-disable-line react-hooks/exhaustive-deps

  const checkout = useMutation<{ url: string }, AxiosError<{ detail?: string }>, string>({
    mutationFn: (plan: string) => apiClient.createCheckout(plan).then((r) => r.data),
    onSuccess: (d) => { window.location.href = d.url },
    onError: (e) => setBillingError(e?.response?.data?.detail || 'Could not start checkout.'),
  })

  // Mutation variables identify which button was clicked — the API call itself takes no arguments.
  const portal = useMutation<{ url: string }, AxiosError<{ detail?: string }>, string | undefined>({
    mutationFn: () => apiClient.createBillingPortal().then((r) => r.data),
    onSuccess: (d) => { window.location.href = d.url },
    onError: (e) => setBillingError(e?.response?.data?.detail || 'Could not open billing portal.'),
  })

  const createKey = useMutation({
    mutationFn: () => apiClient.createApiKey(keyName || undefined).then((r) => r.data),
    onSuccess: (data) => {
      setNewKey(data)
      setKeyName('')
      queryClient.invalidateQueries({ queryKey: ['dev-me'] })
    },
  })

  const revokeKey = useMutation({
    mutationFn: (id: number) => apiClient.revokeApiKey(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dev-me'] }),
  })

  const profile = useMutation({
    mutationFn: (data: { company_name?: string; avatar_url?: string }) => apiClient.updateProfile(data),
    onSuccess: () => { refresh(); queryClient.invalidateQueries({ queryKey: ['dev-me'] }) },
  })

  const onPickAvatar = async (e: ChangeEvent<HTMLInputElement>) => {
    setAvatarError('')
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const avatar_url = await resizeToDataUrl(file)
      profile.mutate({ avatar_url })
    } catch {
      setAvatarError('Could not process that image.')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background font-sans">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--w-accent-ink)]" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />

  const usage = me?.usage
  const limit = usage?.limit ?? user.daily_limit // null = unlimited
  const pct = usage && limit != null && limit > 0 ? Math.min(100, Math.round((usage.used_24h / limit) * 100)) : 0
  const plan = me?.plan ?? user.plan
  const paidPlans = (plansData?.plans ?? []).filter((p) => p.purchasable && p.key !== plan)
  const hasActiveSub = ['active', 'trialing', 'past_due'].includes(me?.subscription_status ?? '')
  const mcpCalls7d = (usageStats?.by_endpoint ?? []).filter((e) => e.endpoint.startsWith('mcp:')).reduce((n, e) => n + e.count, 0)
  const apiCalls7d = Math.max(0, (usageStats?.total ?? 0) - mcpCalls7d)

  return (
    <>
      <Helmet><title>Developer Dashboard | ExploreYC API</title></Helmet>
      <div className="min-h-screen bg-background p-4 md:p-8 font-sans">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">
                Developer Dashboard
              </h1>
              <p className="text-sm text-muted-foreground mt-1">{user.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <Link to="/api-docs">
                <Button className="bg-[#ff6600] hover:bg-[#ff8030] text-black font-semibold">
                  <BookOpen className="h-4 w-4 mr-2" />API Docs
                </Button>
              </Link>
              <Button variant="outline" onClick={logout}><LogOut className="h-4 w-4 mr-2" />Logout</Button>
            </div>
          </div>

          {/* Quick start — clean dark code surface */}
          <div className="mb-6 rounded-lg border border-border bg-[#111317] text-zinc-100 overflow-hidden text-sm">
            <div className="flex items-center justify-between px-4 py-2 border-b border-white/10">
              <span className="font-mono text-xs text-zinc-400">Quick start</span>
            </div>
            <div className="px-4 py-3 grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-2 font-mono text-xs">
              <a href="#keys" className="flex items-baseline gap-2 text-zinc-200 hover:text-white transition-colors">
                <span className="text-orange-400">1.</span>
                <span>Create key<span className="hidden lg:inline text-zinc-400"> — eyc_live_… below</span></span>
              </a>
              <div className="flex items-center gap-2 min-w-0 text-zinc-200">
                <span className="text-orange-400">2.</span>
                <span className="truncate text-emerald-300">curl api.exploreyc.com/api/v1/companies</span>
                <button
                  onClick={() => navigator.clipboard.writeText('curl -H "Authorization: Bearer YOUR_KEY" https://api.exploreyc.com/api/v1/companies')}
                  className="text-zinc-400 hover:text-white transition-colors flex-shrink-0" title="Copy example request"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <Link to="/api-docs" className="group flex items-baseline gap-2 text-zinc-200 hover:text-white transition-colors">
                <span className="text-orange-400">3.</span>
                <span>API reference <span className="text-zinc-400 group-hover:text-orange-400 transition-colors">→ full docs</span></span>
              </Link>
            </div>
          </div>

          {/* Profile */}
          <div className="rounded-xl border border-border bg-card p-6 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="relative flex-shrink-0">
                <Avatar src={me?.avatar_url ?? user.avatar_url} name={(me?.company_name || user.company_name) ?? user.email} size={64} />
                <label className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#ff6600] hover:bg-[#ff8030] rounded-full flex items-center justify-center cursor-pointer border-2 border-background"
                       title="Upload a picture">
                  {profile.isPending ? <Loader2 className="w-3.5 h-3.5 text-black animate-spin" /> : <Camera className="w-3.5 h-3.5 text-black" />}
                  <input type="file" accept="image/*" className="hidden" onChange={onPickAvatar} />
                </label>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm text-muted-foreground mb-2 truncate">{user.email}</div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={company ?? (me?.company_name ?? user.company_name ?? '')}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Company name"
                    className="h-9 max-w-xs"
                  />
                  <Button
                    className="bg-[#ff6600] hover:bg-[#ff8030] text-black font-semibold h-9"
                    disabled={profile.isPending || company === null}
                    onClick={() => profile.mutate({ company_name: company ?? '' })}
                  >
                    Save
                  </Button>
                  {(me?.avatar_url ?? user.avatar_url) && (
                    <button
                      onClick={() => profile.mutate({ avatar_url: '' })}
                      className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                    >
                      Remove photo
                    </button>
                  )}
                </div>
                {avatarError && <p role="alert" className="text-xs text-destructive mt-1">{avatarError}</p>}
              </div>
            </div>
          </div>

          {/* Plan + usage */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="rounded-xl border border-border bg-card p-6">
              <div className="text-sm font-medium text-muted-foreground mb-1">Plan</div>
              <div className="text-3xl font-semibold tracking-tight capitalize text-[var(--w-accent-ink)]">{me?.plan_name || user.plan}</div>
              <p className="text-xs text-muted-foreground mt-2">
                {limit == null ? 'Unlimited calls' : <><span className="font-mono tabular-nums">{limit.toLocaleString()}</span> calls / day · API + MCP · rolling 24h</>}
              </p>
              {hasActiveSub && (
                <button
                  onClick={() => portal.mutate('manage')}
                  disabled={portal.isPending}
                  className="inline-flex items-center gap-1.5 mt-3 text-xs font-medium text-[var(--w-accent-ink)] hover:underline disabled:opacity-50"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {portal.isPending ? 'Opening…' : 'Manage billing →'}
                </button>
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
              <div className="text-sm font-medium text-muted-foreground mb-1">Usage (last 24h)</div>
              <div className="text-3xl font-semibold font-mono tabular-nums">
                {usage?.used_24h ?? 0}<span className="text-sm font-normal text-muted-foreground"> / {limit == null ? '∞' : limit.toLocaleString()}</span>
              </div>
              {limit != null && (
                <div className="mt-3 h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${pct >= 100 ? 'bg-destructive' : pct >= 80 ? 'bg-[#ff6600]' : 'bg-emerald-500'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-2">
                {limit == null ? 'No cap on this plan' : <><span className="font-mono tabular-nums">{usage?.remaining ?? '—'}</span> remaining</>}
              </p>
            </div>
          </div>

          {/* Billing */}
          {billingResult === 'success' && (
            <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2"><Check className="h-4 w-4" /> Subscription active — your new limit is live.</span>
              <button onClick={() => setSearchParams({}, { replace: true })} className="text-xs underline underline-offset-2 opacity-80 hover:opacity-100">Dismiss</button>
            </div>
          )}
          {billingError && (
            <div role="alert" className="mb-6 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" /> {billingError}
            </div>
          )}
          {plan !== 'unlimited' && paidPlans.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-6 mb-6">
              <h2 className="text-xl font-semibold tracking-tight mb-1 flex items-center gap-2">
                <Zap className="h-5 w-5 text-[var(--w-accent-ink)]" /> Upgrade your plan
              </h2>
              <p className="text-sm text-muted-foreground mb-4">
                {hasActiveSub
                  ? 'Plan changes and cancellation are handled in the billing portal.'
                  : 'Monthly subscription via Stripe — cancel anytime from this dashboard.'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {paidPlans.map((p) => {
                  const featured = p.key === 'pro' && plan === 'free'
                  return (
                    <div
                      key={p.key}
                      className={`flex flex-col gap-2.5 p-5 rounded-xl bg-background ${
                        featured
                          ? 'border-2 border-[#ff6600]'
                          : 'border border-border hover:border-foreground/30 transition-colors'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-lg flex items-center gap-2">
                          {p.name}
                          {featured && (
                            <span className="text-xs font-medium text-[var(--w-accent-ink)] bg-[#ff6600]/10 rounded-full px-2 py-0.5">
                              Recommended
                            </span>
                          )}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--w-accent-ink)] font-semibold text-xl">
                          ${p.price_usd_month}<span className="text-xs text-muted-foreground font-normal font-sans">/mo</span>
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {p.daily_limit == null ? 'Unlimited calls' : <><span className="font-mono tabular-nums">{p.daily_limit.toLocaleString()}</span> calls / day · API + MCP</>}
                        {p.daily_limit != null && limit != null && p.daily_limit > limit && (
                          <span className="text-emerald-700 dark:text-emerald-400"> · <span className="font-mono tabular-nums">{Math.round(p.daily_limit / Math.max(1, limit))}×</span> your current limit</span>
                        )}
                      </p>
                      <Button
                        className="mt-1 bg-[#ff6600] hover:bg-[#ff8030] text-black font-semibold"
                        disabled={checkout.isPending || portal.isPending}
                        onClick={() => (hasActiveSub ? portal.mutate(p.key) : checkout.mutate(p.key))}
                      >
                        {(checkout.isPending && checkout.variables === p.key) || (portal.isPending && portal.variables === p.key)
                          ? <Loader2 className="h-4 w-4 animate-spin" />
                          : hasActiveSub ? 'Change plan' : `Subscribe — $${p.price_usd_month}/mo`}
                      </Button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Usage — last 7 days */}
          <div className="rounded-xl border border-border bg-card p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2">
                <Activity className="h-5 w-5 text-[var(--w-accent-ink)]" /> Usage — last 7 days
              </h2>
              <span className="text-sm text-muted-foreground">
                <span className="font-mono tabular-nums">{usageStats?.total ?? 0}</span> calls
                <span className="ml-2 text-xs">
                  (API <span className="font-mono tabular-nums">{apiCalls7d}</span> · MCP <span className="font-mono tabular-nums">{mcpCalls7d}</span>)
                </span>
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 h-48">
                {usageStats && usageStats.series.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={usageStats.series} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                      <XAxis
                        dataKey="date"
                        tickFormatter={(d) => new Date(d).toLocaleDateString(undefined, { weekday: 'short' })}
                        tick={{ fontSize: 11 }}
                        stroke="hsl(var(--muted-foreground))"
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,102,0,0.08)' }}
                        contentStyle={{ fontSize: 12, background: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                        labelFormatter={(d) => new Date(d as string).toLocaleDateString()}
                        formatter={(v) => [`${v} calls`, '']}
                      />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        {usageStats.series.map((_, i) => <Cell key={i} fill="#ff6600" />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                    No calls yet. Make an API request or ask your AI assistant to see usage here.
                  </div>
                )}
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2">Top endpoints &amp; MCP tools</div>
                {usageStats && usageStats.by_endpoint.length > 0 ? (
                  <div className="space-y-1.5">
                    {usageStats.by_endpoint.slice(0, 6).map((e) => (
                      <div key={e.endpoint} className="flex items-center justify-between gap-2 text-xs font-mono">
                        <span className="truncate text-muted-foreground" title={e.endpoint}>
                          {e.endpoint.startsWith('mcp:') ? <><span className="text-[var(--w-accent-ink)]">MCP</span> {e.endpoint.slice(4)}</> : e.endpoint}
                        </span>
                        <span className="text-foreground tabular-nums">{e.count}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">—</div>
                )}
              </div>
            </div>
          </div>

          {/* Connect the MCP with this account's key */}
          <div className="rounded-xl border border-border bg-card p-6 mb-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between mb-4">
              <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2">
                <Plug className="h-5 w-5 text-[var(--w-accent-ink)]" /> Connect the MCP with your key
              </h2>
              <span className="text-xs text-muted-foreground">Tool calls then count toward this plan and show above.</span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-[#121417] px-4 py-3 font-mono text-[13px] text-white">
              <span className="truncate">https://api.exploreyc.com/mcp<span className="text-[#ff914d]">?key=YOUR_KEY</span></span>
              <CopyButton value="https://api.exploreyc.com/mcp?key=YOUR_KEY" />
            </div>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-lg border border-border p-3">
                <ClaudeLogo size={18} />
                <p className="text-muted-foreground"><span className="font-medium text-foreground">Claude / ChatGPT:</span> Settings → Connectors → Add custom connector, and paste the URL with your key.</p>
              </div>
              <div className="flex items-start gap-2.5 rounded-lg border border-border p-3">
                <CursorLogo size={18} />
                <p className="text-muted-foreground"><span className="font-medium text-foreground">Cursor / Claude Code:</span> use the plain URL and send <code className="font-mono text-xs">Authorization: Bearer YOUR_KEY</code>.</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Replace YOUR_KEY with a key from below (shown once when you create it). Without a key the MCP still works under fair-use limits, but calls won't show here.
            </p>
          </div>

          {/* API keys */}
          <div className="rounded-xl border border-border bg-card p-6 scroll-mt-24" id="keys">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-[var(--w-accent-ink)]" /> API Keys
              </h2>
              <div className="flex items-center gap-2">
                <Input
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder="Key name (optional)"
                  className="h-9 w-48"
                />
                <Button
                  className="bg-[#ff6600] hover:bg-[#ff8030] text-black font-semibold"
                  disabled={createKey.isPending}
                  onClick={() => createKey.mutate()}
                >
                  {createKey.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4 mr-1" />New key</>}
                </Button>
              </div>
            </div>

            {isLoading ? (
              <div className="py-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-[var(--w-accent-ink)]" /></div>
            ) : me && me.keys.length > 0 ? (
              <div className="divide-y divide-border">
                {me.keys.map((k) => (
                  <div key={k.id} className="flex items-center justify-between py-3 gap-3">
                    <div className="min-w-0">
                      <div className="text-sm truncate">
                        <span className={`font-mono ${k.is_active ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>{k.key_prefix}</span>
                        <span className="font-mono text-muted-foreground">…</span>
                        {k.name && <span className="ml-2 text-muted-foreground">({k.name})</span>}
                        {!k.is_active && <span className="ml-2 text-xs font-medium text-destructive">Revoked</span>}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Created {new Date(k.created_at).toLocaleDateString()} ·{' '}
                        {k.last_used_at ? `last used ${new Date(k.last_used_at).toLocaleDateString()}` : 'never used'}
                      </div>
                    </div>
                    {k.is_active && (
                      <button
                        onClick={() => revokeKey.mutate(k.id)}
                        disabled={revokeKey.isPending}
                        className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:text-destructive/80 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No keys yet. Create one to start calling the API.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* One-time key reveal */}
      <Dialog open={!!newKey} onOpenChange={(open) => !open && setNewKey(null)}>
        <DialogContent className="font-sans">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-semibold tracking-tight">
              <KeyRound className="h-5 w-5 text-[var(--w-accent-ink)]" /> Your new API key
            </DialogTitle>
            <DialogDescription>
              Copy it now — for security we only store a hash and <strong>won't show it again</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 rounded-lg border border-border bg-[#111317] text-emerald-300 p-3 font-mono text-sm break-all">
            {newKey?.api_key}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-[var(--w-accent-ink)]">
              <AlertCircle className="h-4 w-4 shrink-0" /> Store it in a secret manager.
            </div>
            {newKey && <CopyButton value={newKey.api_key} />}
          </div>
          <Button className="mt-4 w-full bg-[#ff6600] hover:bg-[#ff8030] text-black font-semibold" onClick={() => setNewKey(null)}>
            I've saved my key
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
