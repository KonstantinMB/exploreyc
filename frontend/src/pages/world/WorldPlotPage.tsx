// /world/p/:id — plot permalink (share target). Owner sees manage controls.
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  ExternalLink,
  ImagePlus,
  Megaphone,
} from 'lucide-react'
import worldApi, { type PlotPatchRequest, type WorldPlot } from '../../lib/worldApi'
import { PageHeader } from '../../components/ui/PageHeader'
import { DotPattern } from '../../components/ui/dot-pattern'
import {
  Money,
  Rank,
  WorldButton,
  WorldCard,
  WorldChip,
  WorldHeading,
  WorldLogo,
  WorldRowButton,
  WORLD_FOCUS_CLASS,
} from '../../components/world/ui'
import { worldButtonClass } from '../../components/world/styles'
import CountUp from '../../components/world/boards/CountUp'
import { isoFlag, shortDate } from '../../components/world/boards/format'
import { formatDollars, PROMOTION_TIERS } from '../../components/world/constants'
import TopUpModal from '../../components/world/stake/TopUpModal'

/**
 * Text input styled from the World tokens. There is no world.css input class to
 * reach for, so the rules live here — `world-focus` supplies the same compliant
 * ring the primitives use rather than a hand-rolled one.
 */
const INPUT_CLASS =
  'world-focus w-full rounded-sm border border-border bg-card px-3 py-2 text-sm text-foreground outline-none transition-colors duration-150 placeholder:text-muted-foreground focus:border-[#FB651E]/40'

/**
 * A standing. `null` is "unranked", never a placeholder number; a top-three
 * standing gets the same medal disc as the leaderboard, which is how a plot
 * owner finds out they are on the podium. See <Rank> for why the medal is
 * never the only channel.
 */
function RankChip({ label, rank }: { label: string; rank: number | null }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs">
      <span className="text-muted-foreground">{label}</span>
      {rank == null ? (
        <span className="font-semibold text-muted-foreground">unranked</span>
      ) : rank <= 3 ? (
        <Rank n={rank} />
      ) : (
        <span className="world-num text-sm font-bold text-foreground">
          #{rank}
        </span>
      )}
    </span>
  )
}

/** Centred single-message shell for the not-found / loading states. */
function PlotMessage({ children }: { children: ReactNode }) {
  return (
    <div className="world-root flex min-h-screen items-center justify-center p-4">
      <WorldCard className="w-full max-w-sm p-6 text-center">{children}</WorldCard>
    </div>
  )
}

/**
 * One owner control per card, each with its own heading and explanation, so the
 * manage area reads as three decisions rather than one wall of inputs.
 */
function OwnerSection({
  title,
  description,
  children,
}: {
  title: string
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <WorldCard as="section" className="p-5">
      <WorldHeading level={3} className="mb-1">
        {title}
      </WorldHeading>
      {description ? (
        <p className="mb-4 text-sm text-muted-foreground">{description}</p>
      ) : null}
      {children}
    </WorldCard>
  )
}

/** Owner-only identity edit form. PATCH re-runs moderation server-side. */
function PlotEditForm({ plot, onSaved }: { plot: WorldPlot; onSaved: () => void }) {
  const [form, setForm] = useState<PlotPatchRequest>({
    name: plot.name,
    url: plot.url ?? '',
    tagline: plot.tagline ?? '',
    founder_name: plot.founder_name ?? '',
    founder_title: plot.founder_title ?? '',
    founder_link: plot.founder_link ?? '',
  })
  const [message, setMessage] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const mutation = useMutation({
    mutationFn: (patch: PlotPatchRequest) => worldApi.updatePlot(plot.id, patch),
    onSuccess: () => {
      setFailed(false)
      setMessage('Saved — edits go through the same moderation check as new plots.')
      onSaved()
    },
    onError: (err) => {
      const detail = isAxiosError(err) ? err.response?.data?.detail : null
      setFailed(true)
      setMessage(typeof detail === 'string' ? detail : 'Could not save — try again.')
    },
  })

  const set = (key: keyof PlotPatchRequest) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  // Grouped, because "what is this plot" and "who is behind it" are two
  // different questions and the flat six-field list made them look like one.
  const groups: {
    legend: string
    fields: { key: keyof PlotPatchRequest; label: string; required?: boolean }[]
  }[] = [
    {
      legend: 'The startup',
      fields: [
        { key: 'name', label: 'Startup name', required: true },
        { key: 'url', label: 'Website' },
        { key: 'tagline', label: 'Tagline' },
      ],
    },
    {
      legend: 'The founder',
      fields: [
        { key: 'founder_name', label: 'Founder name' },
        { key: 'founder_title', label: 'Founder title' },
        { key: 'founder_link', label: 'Founder link' },
      ],
    },
  ]

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        setMessage(null)
        mutation.mutate(form)
      }}
      className="flex flex-col gap-5"
    >
      {groups.map((group) => (
        <fieldset key={group.legend} className="min-w-0">
          <legend className="mb-2 text-xs font-bold text-muted-foreground">
            {group.legend}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {group.fields.map((f) => (
              <div key={f.key} className="flex min-w-0 flex-col gap-1.5">
                <label
                  htmlFor={`plot-${f.key}`}
                  className="text-xs font-semibold text-foreground"
                >
                  {f.label}
                  {f.required ? (
                    <span className="ml-1 text-[#FB651E]" aria-hidden>
                      *
                    </span>
                  ) : null}
                </label>
                <input
                  id={`plot-${f.key}`}
                  value={(form[f.key] as string) ?? ''}
                  onChange={set(f.key)}
                  required={f.required}
                  maxLength={200}
                  className={INPUT_CLASS}
                />
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <WorldButton type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Save changes'}
        </WorldButton>
        {message && (
          <p
            role={failed ? 'alert' : 'status'}
            className="text-xs text-muted-foreground"
          >
            {message}
          </p>
        )}
      </div>
    </form>
  )
}

/** Owner-only logo upload: file -> data URL -> POST, mirroring the avatar pattern. */
function LogoUpload({ plot, onSaved }: { plot: WorldPlot; onSaved: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const mutation = useMutation({
    mutationFn: (dataUrl: string) => worldApi.uploadPlotLogo(plot.id, dataUrl),
    onSuccess: () => {
      setFailed(false)
      setMessage('Logo updated.')
      onSaved()
    },
    onError: () => {
      setFailed(true)
      setMessage('Upload failed — try a smaller image.')
    },
  })

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      setFailed(true)
      setMessage('That image is over 2 MB — pick a smaller one.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setFailed(false)
      setMessage(null)
      mutation.mutate(String(reader.result))
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={onFile}
        className="sr-only"
        id="plot-logo-input"
      />
      <WorldButton
        variant="secondary"
        disabled={mutation.isPending}
        onClick={() => inputRef.current?.click()}
      >
        <ImagePlus className="h-4 w-4" aria-hidden />
        {mutation.isPending ? 'Uploading…' : plot.logo_url ? 'Replace logo' : 'Upload logo'}
      </WorldButton>
      {message && (
        <p role={failed ? 'alert' : 'status'} className="text-xs text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  )
}

/** Owner-only promote panel: featured tiers -> Stripe checkout. */
function PromotePanel({ plot }: { plot: WorldPlot }) {
  const [error, setError] = useState<string | null>(null)
  const [slotsFull, setSlotsFull] = useState(false)

  const mutation = useMutation({
    mutationFn: (tier: '7d' | '30d') =>
      worldApi.createPromotionCheckout({ plot_id: plot.id, tier }),
    onSuccess: ({ data }) => {
      window.location.href = data.checkout_url
    },
    onError: (err) => {
      if (isAxiosError(err) && err.response?.status === 409) {
        setSlotsFull(true)
        return
      }
      const detail = isAxiosError(err) ? err.response?.data?.detail : null
      setError(typeof detail === 'string' ? detail : 'Checkout failed — try again.')
    },
  })

  if (slotsFull) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        All {plot.country_name} featured slots are taken right now. Slots free up when a promotion
        ends — check back soon.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {PROMOTION_TIERS.map((tier) => (
          <div
            key={tier.id}
            className="flex flex-col justify-between gap-3 rounded-sm border border-border bg-background/60 p-3.5"
          >
            <div>
              <p className="font-mono text-sm font-bold text-foreground">
                {tier.label} — {formatDollars(tier.price_cents)}/{tier.cadence}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{tier.description}</p>
            </div>
            <WorldButton
              variant="secondary"
              block
              disabled={mutation.isPending}
              onClick={() => {
                setError(null)
                mutation.mutate(tier.id)
              }}
            >
              <Megaphone className="h-4 w-4 text-[#FB651E]" aria-hidden />
              {tier.label} — {formatDollars(tier.price_cents)}/{tier.cadence}
            </WorldButton>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Looking for Country Sponsor ($99/mo) or Global Sponsor ($249/mo)?{' '}
        <Link to="/advertise" className="world-link">
          See sponsorship options
        </Link>
        .
      </p>
      {error && (
        // With one hue in the system, an error can't be "the red one". It gets
        // a distinct shape instead — a tinted, accent-bordered box — plus
        // role="alert", so it never relies on colour to read as a problem.
        <p
          role="alert"
          className="rounded-sm border border-[#FB651E]/40 bg-[#FB651E]/[0.05] px-3 py-2 text-xs font-semibold text-foreground"
        >
          {error}
        </p>
      )}
    </div>
  )
}

export default function WorldPlotPage() {
  const { id: rawId } = useParams<{ id: string }>()
  const id = rawId ?? ''
  const queryClient = useQueryClient()
  const [topUpOpen, setTopUpOpen] = useState(false)

  const plotQuery = useQuery({
    queryKey: ['world', 'plot', id],
    queryFn: () => worldApi.getPlot(id).then((r) => r.data),
    enabled: id.length > 0,
  })
  const plot = plotQuery.data
  const trackedViewPlotId = useRef<string | null>(null)

  useEffect(() => {
    if (!plot?.id || trackedViewPlotId.current === plot.id) return
    const numericId = Number(plot.id)
    if (!Number.isFinite(numericId)) return
    trackedViewPlotId.current = plot.id
    worldApi.trackPlot(numericId, 'view').catch(() => {})
  }, [plot?.id])

  // Country-scoped richest board: this plot's in-country rank + cents_to_beat.
  const countryBoard = useQuery({
    queryKey: ['world', 'board', 'richest', `country:${plot?.country_iso}`],
    queryFn: () => worldApi.getBoard('richest', `country:${plot!.country_iso}`).then((r) => r.data),
    enabled: !!plot,
  })
  const cityBoard = useQuery({
    queryKey: ['world', 'board', 'richest', `city:${plot?.city_id}`],
    queryFn: () => worldApi.getBoard('richest', `city:${plot!.city_id}`).then((r) => r.data),
    enabled: plot?.city_id != null,
  })

  const invalidatePlot = () => queryClient.invalidateQueries({ queryKey: ['world', 'plot', id] })

  if (!id || plotQuery.isError) {
    return (
      <PlotMessage>
        <WorldHeading level={3} className="mb-2 justify-center">
          Plot not found
        </WorldHeading>
        <p role="alert" className="mb-5 text-sm text-muted-foreground">
          There is no plot at this address. It may have been removed.
        </p>
        <Link to="/world" className={worldButtonClass('secondary', 'md')}>
          Back to the globe
        </Link>
      </PlotMessage>
    )
  }

  if (plotQuery.isLoading || !plot) {
    return (
      <PlotMessage>
        <p role="status" className="text-sm text-muted-foreground">
          Digging up this plot…
        </p>
      </PlotMessage>
    )
  }

  const countryRank = countryBoard.data?.rows.find((r) => r.plot_id === plot.id)?.rank ?? null
  const cityRank = cityBoard.data?.rows.find((r) => r.plot_id === plot.id)?.rank ?? null
  const toBeat = countryBoard.data?.cents_to_beat ?? null
  const isMine = plot.is_mine === true
  // Absolute: social crawlers do not resolve relative og:image paths.
  const ogImage = `${window.location.origin}/og-world.png`

  /** The one conversion sentence, shared by the visitor and owner cards. */
  const toBeatLine = (
    <>
      {toBeat != null ? (
        <>
          <Money cents={toBeat} className="text-[#FB651E]" /> takes #1 in{' '}
          {plot.country_name}.
        </>
      ) : (
        <>
          Price to take #1 in {plot.country_name}: <Money cents={null} />.
        </>
      )}
    </>
  )

  return (
    <div className="world-root relative min-h-screen overflow-x-hidden">
      <Helmet>
        <title>{`${plot.name} — ExploreYC World`}</title>
        {/* A founding plot has a $0 stake, so "with $0 staked" would be a
            truthful sentence that reads as a broken one. The share card says
            what it actually is instead. */}
        <meta
          name="description"
          content={
            plot.founding
              ? `${plot.name} holds a founding listing in ${plot.country_name} on ExploreYC World.`
              : `${plot.name} is promoted in ${plot.country_name} with ${formatDollars(plot.total_cents)} in visibility spend on ExploreYC World.`
          }
        />
        <meta property="og:title" content={`${plot.name} — ExploreYC World`} />
        <meta
          property="og:description"
          content={
            plot.founding
              ? `A founding listing in ${plot.country_name}.`
              : `${formatDollars(plot.total_cents)} visibility spend in ${plot.country_name}.`
          }
        />
        <meta property="og:image" content={ogImage} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={ogImage} />
      </Helmet>

      <DotPattern color="hsl(var(--primary) / 0.12)" size={24} radius={0.5} />

      <div className="container relative mx-auto max-w-3xl px-4 py-6 sm:py-8">
        <Link
          to="/world"
          className={`${WORLD_FOCUS_CLASS} mb-5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-muted-foreground transition-colors hover:text-[#FB651E]`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to the globe
        </Link>

        {/* The page's one `$ command`. Everything below is a plain heading. */}
        <PageHeader
          command={`$ world --plot ${plot.id}`}
          title={plot.name}
          subtitle={plot.tagline || `A plot in ${plot.country_name}.`}
        />

        {/* The mark and the standings.
            The NAME AND TAGLINE ARE NOT REPEATED HERE — <PageHeader> above
            already prints both, and a card that says "Stripe / Payments
            infrastructure for the internet" three lines under a heading that
            says exactly that is the kind of thing that makes a page feel
            machine-assembled. This card answers a different question: what does
            this plot's mark look like, is it a paid placement, and where does
            it stand. */}
        <WorldCard flat className="mb-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {/* The plot's own logo if the owner uploaded one, otherwise the
                imported ExploreYC company thumb — a plot linked to a company
                should not show a grey letter when the company's real mark is
                already in the payload. Falls through to the letter only when
                neither exists. */}
            <WorldLogo
              src={plot.logo_url ?? plot.company?.logo_url}
              name={plot.name}
              size={56}
            />
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <RankChip label={plot.country_name} rank={countryRank} />
              {plot.city_name && <RankChip label={plot.city_name} rank={cityRank} />}
              <span className="inline-flex items-center gap-2 rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs">
                <span className="text-muted-foreground">Visibility spend</span>
                <CountUp
                  value={plot.total_cents}
                  format={formatDollars}
                  className="font-mono text-sm font-bold tabular-nums text-[#FB651E] sm:text-base"
                />
              </span>
              {/* The chip sits BESIDE the stake, not instead of it. A founding
                  plot shows "$0" — the chip is what turns that zero from a
                  number that looks broken into a fact that explains itself. */}
              {plot.founding && <WorldChip tone="founding" />}
              {plot.promoted && <WorldChip tone="promoted" />}
            </div>
          </div>
        </WorldCard>

        {/* ---- the ExploreYC connection ------------------------------------
            A plot bought on top of an imported seed pin IS a company in the
            ExploreYC database, and until now the page said nothing about it —
            `company_id` sat in the payload with no route out. This is that
            route: one row, straight to /company/<slug>, with the facts the
            companies table actually holds and nothing invented for the ones it
            doesn't. Rendered only when the API returned a company. */}
        {plot.company ? (
          <WorldRowButton
            className="mb-4"
            to={`/company/${plot.company.slug}`}
            leading={
              <WorldLogo src={plot.company.logo_url} name={plot.company.name} size={32} />
            }
            title={
              <span className="inline-flex items-center gap-1.5">
                {plot.company.name} on ExploreYC
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </span>
            }
            // Batch and industry only. Team size was a third clause here and it
            // pushed the line 2px past the row at 375px, i.e. into an ellipsis —
            // and of the three it is the one nobody needs in a link label. It is
            // still on the profile this row opens.
            subtitle={
              [plot.company.batch, plot.company.industry].filter(Boolean).join(' · ') ||
              'The full company profile'
            }
            trailing={plot.company.is_hiring ? <WorldChip tone="accent">Hiring</WorldChip> : null}
          />
        ) : null}

        {plot.status === 'pending' && (
          <WorldCard className="mb-4 p-4" flat>
            <p role="status" className="text-sm text-muted-foreground">
              This plot is pending review and stays off the public globe until approved.
            </p>
          </WorldCard>
        )}

        <WorldCard className="mb-4 p-5">
          <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            <div className="flex min-w-0 gap-2">
              <dt className="shrink-0 text-muted-foreground">Location</dt>
              <dd className="min-w-0">
                <Link to={`/world/c/${plot.country_iso}`} className="world-link">
                  <span aria-hidden>{isoFlag(plot.country_iso)}</span> {plot.country_name}
                </Link>
                {plot.city_name ? ` · ${plot.city_name}` : ''}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted-foreground">Planted</dt>
              <dd className="world-num">{shortDate(plot.created_at)}</dd>
            </div>
            {plot.url && (
              <div className="flex min-w-0 gap-2">
                <dt className="shrink-0 text-muted-foreground">Website</dt>
                <dd className="min-w-0">
                  <a
                    href={plot.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      const numericId = Number(plot.id)
                      if (Number.isFinite(numericId)) {
                        worldApi.trackPlot(numericId, 'click').catch(() => {})
                      }
                    }}
                    className="world-link inline-flex max-w-full items-center gap-1"
                  >
                    <span className="truncate">{plot.url}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                  </a>
                </dd>
              </div>
            )}
            {plot.founder_name && (
              <div className="flex min-w-0 gap-2">
                <dt className="shrink-0 text-muted-foreground">Founder</dt>
                <dd className="min-w-0">
                  {plot.founder_link ? (
                    <a
                      href={plot.founder_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="world-link"
                    >
                      {plot.founder_name}
                    </a>
                  ) : (
                    plot.founder_name
                  )}
                  {plot.founder_title ? `, ${plot.founder_title}` : ''}
                </dd>
              </div>
            )}
          </dl>
        </WorldCard>

        {!isMine && (
          <WorldCard className="mb-4 p-5">
            <p className="mb-4 text-sm">{toBeatLine}</p>
            <div className="flex flex-wrap items-center gap-3">
              {/* Straight at the country this plot is in: that panel is where
                  the stake modal opens from, and it is the only purchase path
                  there is. */}
              <Link
                to={`/world/c/${plot.country_iso}`}
                className={worldButtonClass('primary', 'lg')}
              >
                Feature your startup in {plot.country_name} — from $5
                <ChevronRight className="h-5 w-5" aria-hidden />
              </Link>
              <p className="text-[11px] text-muted-foreground">
                One-time Stripe payment. Non-refundable. Country ranking depends on total spend.
              </p>
            </div>
          </WorldCard>
        )}

        {isMine && (() => {
          const views = plot.views_count ?? 0
          const clicks = plot.outbound_clicks ?? 0
          const ctr = views > 0 ? `${((clicks / views) * 100).toFixed(1)}%` : '—'
          return (
            <div className="flex flex-col gap-4">
              <WorldHeading level={2} className="mt-2">
                Manage your listing
              </WorldHeading>

              <OwnerSection
                title="Placement performance"
                description="Metrics count visits to this listing page and clicks on your outbound website link."
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-sm border border-border bg-background/60 p-3">
                    <p className="text-xs text-muted-foreground">Profile views</p>
                    <p className="world-num mt-1 font-mono text-xl font-bold text-foreground">
                      {views.toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="rounded-sm border border-border bg-background/60 p-3">
                    <p className="text-xs text-muted-foreground">Outbound clicks</p>
                    <p className="world-num mt-1 font-mono text-xl font-bold text-foreground">
                      {clicks.toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="rounded-sm border border-border bg-background/60 p-3">
                    <p className="text-xs text-muted-foreground">CTR</p>
                    <p className="world-num mt-1 font-mono text-xl font-bold text-[#FB651E]">
                      {ctr}
                    </p>
                  </div>
                </div>
              </OwnerSection>

              <OwnerSection
                title="Boost placement"
                description={<>Increase your country visibility spend to rank higher. {toBeatLine}</>}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <WorldButton size="lg" onClick={() => setTopUpOpen(true)}>
                    Boost visibility
                  </WorldButton>
                  <p className="text-[11px] text-muted-foreground">
                    One-time Stripe payment. Non-refundable. Country ranking depends on total spend.
                  </p>
                </div>
              </OwnerSection>

              <OwnerSection
                title="Edit details"
                description="Your logo, what you do, and who is behind it. Every edit is re-checked by moderation before it goes live."
              >
                <div className="mb-5">
                  <LogoUpload plot={plot} onSaved={invalidatePlot} />
                </div>
                <PlotEditForm key={plot.updated_at} plot={plot} onSaved={invalidatePlot} />
              </OwnerSection>

              <OwnerSection
                title="Promote"
                description="An orange beacon on the globe, a slot in the Featured rail, and a visible “Promoted” label — paid placement is always labelled as paid."
              >
                <PromotePanel plot={plot} />
              </OwnerSection>
            </div>
          )
        })()}
      </div>

      {/* TOP-UP. One number, then Stripe. This used to be the entire claim
          wizard rendered inside a dialog with `initial.plotId` set — four gated
          steps and a seven-field identity form so that an owner could type one
          amount. The wizard is deleted; <TopUpModal> is the amount. */}
      {topUpOpen ? (
        <TopUpModal plot={plot} centsToBeat={toBeat} onClose={() => setTopUpOpen(false)} />
      ) : null}

    </div>
  )
}
