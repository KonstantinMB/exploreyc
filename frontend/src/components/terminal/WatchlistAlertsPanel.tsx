import { useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { AlertCircle, Bell, CheckCircle2 } from 'lucide-react'
import { api } from '../../lib/api'

export interface WatchlistAlertsPanelProps {
  watchedIds: number[]
  watchedNames?: string[]
}

interface SubscribeResponse {
  id: number
  email: string | null
  webhook_url: string | null
  company_ids: number[]
  active: boolean
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const BLOCKED_HOSTS = new Set([
  'localhost',
  'localhost.localdomain',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
])

function validateWebhookInput(raw: string): string | null {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:' || !parsed.hostname) {
      return 'Webhook URL must start with https://'
    }
    const host = parsed.hostname.toLowerCase()
    if (
      BLOCKED_HOSTS.has(host) ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return 'Webhook URL cannot point to localhost or an internal host.'
    }
    return null
  } catch {
    return 'Enter a valid https:// webhook URL.'
  }
}

export function WatchlistAlertsPanel({
  watchedIds,
  watchedNames = [],
}: WatchlistAlertsPanelProps) {
  const [email, setEmail] = useState('')
  const [webhookUrl, setWebhookUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const count = watchedIds.length
  const previewNames = watchedNames.slice(0, 3)
  const remainingCount = Math.max(0, watchedNames.length - previewNames.length)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (count === 0) {
      setError('Star at least one startup before subscribing to alerts.')
      return
    }
    if (count > 50) {
      setError('Watchlist alerts support up to 50 starred startups at a time.')
      return
    }

    const cleanEmail = email.trim()
    const cleanWebhook = webhookUrl.trim()

    if (!cleanEmail && !cleanWebhook) {
      setError('Enter an email address or an https:// Slack/webhook URL.')
      return
    }

    if (cleanEmail && !EMAIL_RE.test(cleanEmail)) {
      setError('Enter a valid email address.')
      return
    }

    if (cleanWebhook) {
      const webhookErr = validateWebhookInput(cleanWebhook)
      if (webhookErr) {
        setError(webhookErr)
        return
      }
    }

    setSubmitting(true)
    try {
      const res = await api.post<SubscribeResponse>('/api/terminal/alerts', {
        email: cleanEmail || null,
        webhook_url: cleanWebhook || null,
        company_ids: watchedIds,
      })
      const channels = [
        res.data.email ? 'email' : null,
        res.data.webhook_url ? 'webhook' : null,
      ]
        .filter(Boolean)
        .join(' + ')
      const monitoredCount = res.data.company_ids?.length ?? count
      setSuccess(
        `Alerts active via ${channels || 'your channel'} for ${monitoredCount} starred startup${monitoredCount === 1 ? '' : 's'}.`,
      )
      setEmail('')
      setWebhookUrl('')
    } catch (err) {
      const detail = isAxiosError(err) ? err.response?.data?.detail : null
      setError(
        typeof detail === 'string'
          ? detail
          : 'Could not save alert subscription. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section
      className="tm-panel bg-[var(--surface,#0a131c)] border border-[var(--frame,#263745)]"
      aria-label="Watchlist alerts"
    >
      <h2>
        <span className="inline-flex items-center gap-1.5 text-[var(--action,#ff914c)]">
          <Bell size={13} aria-hidden />
          Watchlist alerts
        </span>
        <span>
          {count} {count === 1 ? 'startup' : 'startups'}
        </span>
      </h2>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-3.5 text-xs">
        <p className="text-[var(--soft,#a4b9ca)] leading-relaxed">
          {count > 0 ? (
            <>
              Get notified when any of your{' '}
              <strong className="text-[var(--ink,#e7eff5)]">
                {count} starred startup{count === 1 ? '' : 's'}
              </strong>{' '}
              change hiring, funding, or batch status
              {previewNames.length > 0 ? (
                <>
                  {' '}
                  ({previewNames.join(', ')}
                  {remainingCount > 0 ? ` +${remainingCount} more` : ''}).
                </>
              ) : (
                '.'
              )}
            </>
          ) : (
            'Star companies in the screener to monitor them via email or Slack webhook.'
          )}
        </p>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="tm-alert-email"
            className="text-[11px] font-medium text-[var(--soft,#a4b9ca)]"
          >
            Email
          </label>
          <input
            id="tm-alert-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (error) setError(null)
            }}
            placeholder="you@company.com"
            maxLength={254}
            className="w-full min-h-[34px] border border-[var(--frame,#263745)] bg-[#050b11] px-2.5 py-1.5 text-xs text-[var(--ink,#e7eff5)] placeholder:text-[#6e8497] focus:border-[var(--action,#ff914c)] focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="tm-alert-webhook"
            className="text-[11px] font-medium text-[var(--soft,#a4b9ca)]"
          >
            Slack / HTTP webhook URL
          </label>
          <input
            id="tm-alert-webhook"
            type="url"
            value={webhookUrl}
            onChange={(e) => {
              setWebhookUrl(e.target.value)
              if (error) setError(null)
            }}
            placeholder="https://hooks.slack.com/services/..."
            maxLength={500}
            className="w-full min-h-[34px] border border-[var(--frame,#263745)] bg-[#050b11] px-2.5 py-1.5 text-xs text-[var(--ink,#e7eff5)] placeholder:text-[#6e8497] focus:border-[var(--action,#ff914c)] focus:outline-none"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-1.5 text-[11px] leading-snug text-[#ffb69e]"
          >
            <AlertCircle size={13} className="mt-0.5 shrink-0" aria-hidden />
            <span>{error}</span>
          </p>
        )}

        {success && (
          <p
            role="status"
            className="flex items-start gap-1.5 text-[11px] leading-snug text-[var(--good,#68ddb8)]"
          >
            <CheckCircle2 size={13} className="mt-0.5 shrink-0" aria-hidden />
            <span>{success}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || count === 0}
          className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 border border-[var(--action,#ff914c)] bg-[var(--action,#ff914c)] px-3 py-1.5 text-xs font-semibold text-[#0a131c] transition-colors hover:bg-[#ffa66d] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {submitting
            ? 'Saving alert…'
            : `Enable alerts (${count} ${count === 1 ? 'startup' : 'startups'})`}
        </button>
      </form>
    </section>
  )
}

export default WatchlistAlertsPanel
