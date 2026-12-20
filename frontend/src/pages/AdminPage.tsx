import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import {
  Shield,
  ShieldCheck,
  Play,
  RefreshCw,
  Database,
  TrendingUp,
  DollarSign,
  Building2,
  Clock,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Mail,
  Send,
  Eye,
  Lightbulb
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { api } from '../lib/api';

interface EnrichmentStats {
  total_companies: number;
  enriched_count: number;
  unenriched_count: number;
  with_funding_amount: number;
  with_funding_rounds: number;
  recent_enrichments_24h: number;
  enrichment_percentage: number;
  funding_data_percentage: number;
  top_enriched: Array<{
    id: number;
    name: string;
    batch: string;
    funding_total_usd: number | null;
    funding_last_round_name: string | null;
    funding_last_round_date: string | null;
    investors_count: number | null;
  }>;
  coresignal_enabled: boolean;
}

export function AdminPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [enrichmentParams, setEnrichmentParams] = useState({
    batch: '',
    limit: 100,
    top_only: false,
    force_refresh: false,
    refresh_days: 30
  });

  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [emailTestResult, setEmailTestResult] = useState<{type: 'success' | 'error', message: string} | null>(null);

  // Check if already logged in
  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (token) {
      // Verify session
      fetch('/api/admin/session', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
        .then(res => res.ok ? setIsAuthenticated(true) : localStorage.removeItem('admin_token'))
        .catch(() => localStorage.removeItem('admin_token'))
        .finally(() => setIsLoggingIn(false));
    } else {
      setIsLoggingIn(false);
    }
  }, []);

  // Fetch enrichment stats
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useQuery<EnrichmentStats>({
    queryKey: ['admin-enrichment-stats'],
    queryFn: async () => {
      const token = localStorage.getItem('admin_token');
      const response = await fetch('/api/admin/enrichment/stats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) throw new Error('Failed to fetch stats');
      return response.json();
    },
    enabled: isAuthenticated,
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async ({ username, password }: { username: string; password: string }) => {
      const response = await api.post('/api/admin/login', { username, password });
      return response.data;
    },
    onSuccess: (data) => {
      localStorage.setItem('admin_token', data.token);
      setIsAuthenticated(true);
      setLoginError('');
    },
    onError: () => {
      setLoginError('Invalid credentials');
    }
  });

  // Logout
  const handleLogout = async () => {
    const token = localStorage.getItem('admin_token');
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
    } finally {
      localStorage.removeItem('admin_token');
      setIsAuthenticated(false);
      navigate('/');
    }
  };

  // Start enrichment
  const enrichmentMutation = useMutation({
    mutationFn: async (params: typeof enrichmentParams) => {
      const token = localStorage.getItem('admin_token');
      const queryParams = new URLSearchParams();
      if (params.batch) queryParams.append('batch', params.batch);
      queryParams.append('limit', params.limit.toString());
      queryParams.append('top_only', params.top_only.toString());
      queryParams.append('force_refresh', params.force_refresh.toString());
      if (params.force_refresh) {
        queryParams.append('refresh_days', params.refresh_days.toString());
      }

      const response = await fetch(`/api/admin/enrich-funding/bulk?${queryParams}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) throw new Error('Enrichment failed');
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-enrichment-stats'] });
      // Show different message if all companies already enriched
      if (data.status === 'complete' && data.total === 0) {
        // This will be shown in the error state, but it's actually success
      }
    }
  });

  // Test verification email
  const testVerificationEmailMutation = useMutation({
    mutationFn: async (email: string) => {
      const token = localStorage.getItem('admin_token');
      const response = await fetch('/api/admin/test-verification-email', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email })
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to send test email');
      }
      return response.json();
    },
    onSuccess: () => {
      setEmailTestResult({ type: 'success', message: `Verification email sent to ${testEmailAddress}. Check your inbox.` });
    },
    onError: (error: Error) => {
      setEmailTestResult({ type: 'error', message: `Failed: ${error.message}` });
    }
  });

  // Get email configuration status
  const { data: emailConfig } = useQuery({
    queryKey: ['admin-email-config'],
    queryFn: async () => {
      const token = localStorage.getItem('admin_token');
      const response = await fetch('/api/admin/email-config', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch email config');
      return response.json();
    },
    enabled: isAuthenticated,
  });

  const formatCurrency = (amount: number) => {
    if (amount >= 1_000_000_000) {
      return `$${(amount / 1_000_000_000).toFixed(2)}B`;
    }
    if (amount >= 1_000_000) {
      return `$${(amount / 1_000_000).toFixed(1)}M`;
    }
    return `$${(amount / 1_000).toFixed(0)}K`;
  };

  // Login Form
  if (isLoggingIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background font-sans">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-[var(--w-accent-ink)]" />
          <p className="mt-4 text-sm text-muted-foreground">Verifying session…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <Helmet>
          <title>Admin Login - ExploreYC</title>
        </Helmet>
        <div className="min-h-screen flex items-center justify-center bg-background p-4 font-sans">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md"
          >
            <div className="rounded-xl border border-border bg-card p-8">
              <div className="text-center mb-8">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[#ff6600]/10 mb-4">
                  <Shield className="h-7 w-7 text-[var(--w-accent-ink)]" />
                </div>
                <h1 className="text-2xl font-semibold tracking-tight mb-2">Admin Login</h1>
                <p className="text-sm text-muted-foreground">
                  Access admin dashboard and enrichment tools
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loginMutation.mutate({ username, password });
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Username
                  </label>
                  <Input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin_xxxxxxxx"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Password
                  </label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                </div>

                {loginError && (
                  <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]"
                  disabled={loginMutation.isPending}
                >
                  {loginMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Logging in…
                    </>
                  ) : (
                    'Login'
                  )}
                </Button>
              </form>

              <div className="mt-6 pt-6 border-t border-border">
                <p className="text-xs text-muted-foreground text-center">
                  Credentials are in <code className="font-mono bg-muted px-1.5 py-0.5 rounded">.env</code>
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </>
    );
  }

  // Admin Dashboard
  return (
    <>
      <Helmet>
        <title>Admin Dashboard - ExploreYC</title>
      </Helmet>

      <div className="min-h-screen bg-background p-4 md:p-8 font-sans">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#ff6600]/10">
                <Shield className="h-5 w-5 text-[var(--w-accent-ink)]" />
              </div>
              <h1 className="text-3xl font-semibold tracking-tight">
                Admin Dashboard
              </h1>
            </div>
            <Button
              variant="outline"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>

          {/* Stats Overview */}
          {statsLoading ? (
            <div className="text-center py-12">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-[var(--w-accent-ink)]" />
              <p className="mt-4 text-sm text-muted-foreground">Loading stats…</p>
            </div>
          ) : stats ? (
            <>
              {/* Quick Stats */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="rounded-xl border border-border bg-card p-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-emerald-500/10 rounded-lg">
                      <Database className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-muted-foreground">
                        Enriched
                      </div>
                      <div className="text-2xl font-semibold font-mono tabular-nums">
                        {stats.enriched_count.toLocaleString()}
                        <span className="text-sm font-normal text-muted-foreground ml-1.5">
                          / {stats.total_companies.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-xs text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        {stats.enrichment_percentage.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-muted rounded-lg">
                      <DollarSign className="h-6 w-6 text-[var(--w-accent-ink)]" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-muted-foreground">
                        With funding
                      </div>
                      <div className="text-2xl font-semibold font-mono tabular-nums">
                        {stats.with_funding_amount.toLocaleString()}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        <span className="font-mono tabular-nums">{stats.funding_data_percentage.toFixed(1)}%</span> of enriched
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-muted rounded-lg">
                      <Building2 className="h-6 w-6 text-foreground" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-muted-foreground">
                        Pending
                      </div>
                      <div className="text-2xl font-semibold font-mono tabular-nums">
                        {stats.unenriched_count.toLocaleString()}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        companies remaining
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-[#ff6600]/10 rounded-lg">
                      <Clock className="h-6 w-6 text-[var(--w-accent-ink)]" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-muted-foreground">
                        Recent (24h)
                      </div>
                      <div className="text-2xl font-semibold font-mono tabular-nums">
                        {stats.recent_enrichments_24h.toLocaleString()}
                      </div>
                      <div className="text-xs text-[var(--w-accent-ink)]">
                        last 24 hours
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Enrichment Controls */}
              <div className="rounded-xl border border-border bg-card p-6 mb-8">
                <h2 className="text-xl font-semibold tracking-tight mb-4 flex items-center gap-2">
                  <Play className="h-5 w-5 text-[var(--w-accent-ink)]" />
                  Bulk Enrichment
                  {!enrichmentParams.force_refresh && (
                    <span className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                      <ShieldCheck className="h-3.5 w-3.5" /> Safe mode
                    </span>
                  )}
                </h2>

                {!stats.coresignal_enabled && (
                  <div className="mb-4 p-4 bg-[#ff6600]/10 border border-[#ff6600]/30 rounded-lg">
                    <div className="flex items-center gap-2 text-[var(--w-accent-ink)] text-sm font-medium">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      Coresignal API key not configured
                    </div>
                  </div>
                )}

                {/* Safety mode info */}
                {!enrichmentParams.force_refresh && (
                  <div className="mb-4 p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <div>
                        <span className="font-semibold">Safe Mode Active:</span> Only new companies will be enriched.
                        Already-enriched companies are automatically skipped to save API credits.
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Batch (optional)
                    </label>
                    <Input
                      type="text"
                      placeholder="W25, S24, etc."
                      value={enrichmentParams.batch}
                      onChange={(e) => setEnrichmentParams({ ...enrichmentParams, batch: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Limit
                    </label>
                    <Input
                      type="number"
                      min="1"
                      max="200"
                      value={enrichmentParams.limit}
                      onChange={(e) => setEnrichmentParams({ ...enrichmentParams, limit: parseInt(e.target.value) || 100 })}
                      className="font-mono tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Top Companies Only
                    </label>
                    <label className="flex items-center gap-2 mt-2">
                      <input
                        type="checkbox"
                        checked={enrichmentParams.top_only}
                        onChange={(e) => setEnrichmentParams({ ...enrichmentParams, top_only: e.target.checked })}
                        className="rounded"
                      />
                      <span className="text-sm">Yes</span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Force Re-enrich
                    </label>
                    <label className="flex items-center gap-2 mt-2">
                      <input
                        type="checkbox"
                        checked={enrichmentParams.force_refresh}
                        onChange={(e) => setEnrichmentParams({ ...enrichmentParams, force_refresh: e.target.checked })}
                        className="rounded"
                      />
                      <span className="text-sm">Yes</span>
                    </label>
                  </div>
                </div>

                {/* Refresh days - only show if force_refresh is enabled */}
                {enrichmentParams.force_refresh && (
                  <div className="mb-4 p-4 bg-[#ff6600]/10 border border-[#ff6600]/30 rounded-lg">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-[var(--w-accent-ink)] flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <div className="text-sm text-[var(--w-accent-ink)] font-semibold mb-1.5">
                          Re-enrichment Mode Active
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          This will re-fetch data from Coresignal for companies that were already enriched.
                          Use this to update old data.
                        </p>
                        <div className="flex items-center gap-3">
                          <label className="text-sm">
                            Only re-enrich if older than:
                          </label>
                          <Input
                            type="number"
                            min="0"
                            max="365"
                            value={enrichmentParams.refresh_days}
                            onChange={(e) => setEnrichmentParams({ ...enrichmentParams, refresh_days: parseInt(e.target.value) || 30 })}
                            className="font-mono tabular-nums w-24"
                          />
                          <span className="text-sm text-muted-foreground">days</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          Set to 0 to re-enrich all companies regardless of age
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex gap-3">
                  <Button
                    onClick={() => enrichmentMutation.mutate(enrichmentParams)}
                    disabled={enrichmentMutation.isPending || !stats.coresignal_enabled}
                    className="bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]"
                  >
                    {enrichmentMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Starting…
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 mr-2" />
                        Start Enrichment
                      </>
                    )}
                  </Button>

                  <Button
                    onClick={() => refetchStats()}
                    variant="outline"
                    disabled={statsLoading}
                  >
                    <RefreshCw className={`h-4 w-4 mr-2 ${statsLoading ? 'animate-spin' : ''}`} />
                    Refresh Stats
                  </Button>
                </div>

                {enrichmentMutation.isSuccess && enrichmentMutation.data && (
                  <div className="mt-4 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-sm">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      {enrichmentMutation.data.total === 0 ? (
                        <div>
                          <div className="font-semibold mb-0.5">All companies already enriched</div>
                          <div className="text-xs">
                            {enrichmentMutation.data.message}
                          </div>
                        </div>
                      ) : (
                        <div>
                          Enrichment started successfully! Enriching <span className="font-mono tabular-nums">{enrichmentMutation.data.total}</span> companies.
                          Check backend logs for progress.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {enrichmentMutation.isError && (
                  <div role="alert" className="mt-4 p-4 bg-destructive/10 border border-destructive/30 rounded-lg">
                    <div className="flex items-center gap-2 text-destructive text-sm">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{enrichmentMutation.error?.message || 'Failed to start enrichment'}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Email Testing */}
              <div className="rounded-xl border border-border bg-card p-6 mb-8">
                <h2 className="text-xl font-semibold tracking-tight mb-4 flex items-center gap-2">
                  <Mail className="h-5 w-5 text-[var(--w-accent-ink)]" />
                  Email System Testing
                </h2>

                {/* Email Config Status */}
                <div className="mb-4 p-4 bg-muted/30 border border-border rounded-lg">
                  <div className="text-sm space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Resend API:</span>
                      {emailConfig?.resend_configured ? (
                        <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 font-medium">
                          <CheckCircle2 className="h-4 w-4" />
                          Configured
                        </span>
                      ) : (
                        <span className="text-destructive flex items-center gap-1.5 font-medium">
                          <AlertCircle className="h-4 w-4" />
                          Not Configured
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">From Email:</span>
                      <span className="font-mono text-xs text-foreground">{emailConfig?.from_email || 'Not set'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Cron Secret:</span>
                      {emailConfig?.cron_secret_configured ? (
                        <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 font-medium">
                          <CheckCircle2 className="h-4 w-4" />
                          Configured
                        </span>
                      ) : (
                        <span className="text-destructive flex items-center gap-1.5 font-medium">
                          <AlertCircle className="h-4 w-4" />
                          Not Configured
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {!emailConfig?.resend_configured && (
                  <div className="mb-4 p-4 bg-[#ff6600]/10 border border-[#ff6600]/30 rounded-lg">
                    <div className="flex items-start gap-2 text-[var(--w-accent-ink)] text-sm">
                      <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="font-semibold mb-1">Email not configured</div>
                        <div className="text-xs text-muted-foreground">
                          Set <code className="font-mono">RESEND_API_KEY</code> and <code className="font-mono">RESEND_FROM_EMAIL</code> in environment variables.
                          See <code className="font-mono">SETUP_EMAIL_SCHEDULER.md</code> for instructions.
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Test Email Form */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Test Email Address
                    </label>
                    <Input
                      type="email"
                      placeholder="your@email.com"
                      value={testEmailAddress}
                      onChange={(e) => setTestEmailAddress(e.target.value)}
                    />
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button
                      onClick={() => {
                        if (!testEmailAddress) {
                          setEmailTestResult({ type: 'error', message: 'Please enter an email address' });
                          return;
                        }
                        setEmailTestResult(null);
                        testVerificationEmailMutation.mutate(testEmailAddress);
                      }}
                      disabled={testVerificationEmailMutation.isPending || !emailConfig?.resend_configured}
                      variant="outline"
                    >
                      {testVerificationEmailMutation.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Sending…
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4 mr-2" />
                          Send Test Verification Email
                        </>
                      )}
                    </Button>

                    <a
                      href="/api/admin/digest-preview"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="outline">
                        <Eye className="h-4 w-4 mr-2" />
                        Preview Digest
                      </Button>
                    </a>
                  </div>

                  {/* Test Result */}
                  {emailTestResult && (
                    <div
                      role={emailTestResult.type === 'error' ? 'alert' : 'status'}
                      className={`p-4 rounded-lg border flex items-center gap-2 text-sm ${
                        emailTestResult.type === 'success'
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                          : 'bg-destructive/10 border-destructive/30 text-destructive'
                      }`}
                    >
                      {emailTestResult.type === 'success'
                        ? <CheckCircle2 className="h-4 w-4 shrink-0" />
                        : <AlertCircle className="h-4 w-4 shrink-0" />}
                      <span>{emailTestResult.message}</span>
                    </div>
                  )}

                  {/* Help Text */}
                  <div className="text-xs text-muted-foreground bg-muted/20 border border-border p-3.5 rounded-lg">
                    <div className="font-semibold text-foreground mb-1.5 flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5 text-[var(--w-accent-ink)]" />
                      Testing tips
                    </div>
                    <ul className="space-y-1 ml-4 list-disc">
                      <li>Verification email tests the welcome + email confirmation flow</li>
                      <li>Digest preview shows what would be sent in daily emails (opens in new tab)</li>
                      <li>Check <code className="font-mono">SETUP_EMAIL_SCHEDULER.md</code> for full scheduler setup</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Top Enriched Companies */}
              <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="text-xl font-semibold tracking-tight mb-4 flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-[var(--w-accent-ink)]" />
                  Top Enriched Companies
                </h2>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-border">
                      <tr className="text-left text-xs text-muted-foreground">
                        <th className="pb-2.5 font-medium">Company</th>
                        <th className="pb-2.5 font-medium">Batch</th>
                        <th className="pb-2.5 font-medium">Total Funding</th>
                        <th className="pb-2.5 font-medium">Last Round</th>
                        <th className="pb-2.5 font-medium">Investors</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {stats.top_enriched.map((company) => (
                        <tr key={company.id} className="hover:bg-muted/30 transition-colors">
                          <td className="py-3 font-medium">{company.name}</td>
                          <td className="py-3 text-muted-foreground">{company.batch}</td>
                          <td className="py-3 font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {company.funding_total_usd ? formatCurrency(company.funding_total_usd) : '—'}
                          </td>
                          <td className="py-3 text-muted-foreground">
                            {company.funding_last_round_name || '—'}
                          </td>
                          <td className="py-3 font-mono tabular-nums text-muted-foreground">
                            {company.investors_count || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-12">
              <AlertCircle className="h-12 w-12 mx-auto text-destructive mb-4" />
              <p className="text-sm text-muted-foreground">Failed to load stats</p>
            </div>
          )}

          {/* Public API consumers */}
          <div className="mt-8">
            <ApiConsumersSection />
          </div>
        </div>
      </div>
    </>
  );
}

function adminFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem('admin_token');
  return fetch(path, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
}

const API_PLANS = ['free', 'pro', 'max', 'unlimited'];

interface AdminApiUser {
  id: number;
  email: string;
  company_name?: string | null;
  plan: string;
  active_keys: number;
  status: string;
}

interface AdminApiKey {
  id: number;
  key_prefix: string;
  name?: string | null;
  email: string;
  is_active: boolean;
  last_used_at?: string | null;
}

function ApiConsumersSection() {
  const queryClient = useQueryClient();
  const { data: users } = useQuery<{ users: AdminApiUser[] }>({
    queryKey: ['admin-api-users'],
    queryFn: async () => (await adminFetch('/api/admin/api-users')).json(),
  });
  const { data: keys } = useQuery<{ keys: AdminApiKey[] }>({
    queryKey: ['admin-api-keys'],
    queryFn: async () => (await adminFetch('/api/admin/api-keys')).json(),
  });
  const inval = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-api-users'] });
    queryClient.invalidateQueries({ queryKey: ['admin-api-keys'] });
  };
  const revoke = useMutation({
    mutationFn: (id: number) => adminFetch(`/api/admin/api-keys/${id}/revoke`, { method: 'POST' }),
    onSuccess: inval,
  });
  const setPlan = useMutation({
    mutationFn: ({ id, plan }: { id: number; plan: string }) =>
      adminFetch(`/api/admin/api-users/${id}/plan`, { method: 'POST', body: JSON.stringify({ plan }) }),
    onSuccess: inval,
  });
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      adminFetch(`/api/admin/api-users/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }),
    onSuccess: inval,
  });

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <h2 className="text-xl font-semibold tracking-tight mb-4 flex items-center gap-2">
        <KeyRound className="h-5 w-5 text-[var(--w-accent-ink)]" /> Public API — Users &amp; Keys
      </h2>

      <div className="overflow-x-auto mb-6">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs text-muted-foreground">
            <tr>
              <th className="pb-2.5 font-medium">Email</th>
              <th className="pb-2.5 font-medium">Company</th>
              <th className="pb-2.5 font-medium">Plan</th>
              <th className="pb-2.5 font-medium">Keys</th>
              <th className="pb-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(users?.users || []).map((u) => (
              <tr key={u.id}>
                <td className="py-2.5">{u.email}</td>
                <td className="py-2.5 text-muted-foreground">{u.company_name || '—'}</td>
                <td className="py-2.5">
                  <select value={u.plan} onChange={(e) => setPlan.mutate({ id: u.id, plan: e.target.value })}
                          className="bg-background border border-border rounded px-1.5 py-0.5 text-xs">
                    {API_PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </td>
                <td className="py-2.5 font-mono tabular-nums text-muted-foreground">{u.active_keys}</td>
                <td className="py-2.5">
                  <button onClick={() => setStatus.mutate({ id: u.id, status: u.status === 'active' ? 'suspended' : 'active' })}
                          className={`text-xs font-medium ${u.status === 'active' ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}>
                    {u.status}
                  </button>
                </td>
              </tr>
            ))}
            {!users?.users?.length && <tr><td colSpan={5} className="py-4 text-center text-muted-foreground">No API users yet</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs text-muted-foreground">
            <tr>
              <th className="pb-2.5 font-medium">Key</th>
              <th className="pb-2.5 font-medium">Owner</th>
              <th className="pb-2.5 font-medium">Active</th>
              <th className="pb-2.5 font-medium">Last used</th>
              <th className="pb-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(keys?.keys || []).map((k) => (
              <tr key={k.id}>
                <td className="py-2.5">
                  <code className="font-mono text-xs">{k.key_prefix}…</code>
                  {k.name ? <span className="text-muted-foreground ml-1.5">({k.name})</span> : ''}
                </td>
                <td className="py-2.5 text-muted-foreground">{k.email}</td>
                <td className="py-2.5">{k.is_active ? <span className="text-emerald-700 dark:text-emerald-400">yes</span> : <span className="text-destructive">revoked</span>}</td>
                <td className="py-2.5 text-muted-foreground">{k.last_used_at ? new Date(k.last_used_at).toLocaleDateString() : 'never'}</td>
                <td className="py-2.5 text-right">{k.is_active && (
                  <button onClick={() => revoke.mutate(k.id)} className="text-xs font-medium text-destructive hover:text-destructive/80">Revoke</button>
                )}</td>
              </tr>
            ))}
            {!keys?.keys?.length && <tr><td colSpan={5} className="py-4 text-center text-muted-foreground">No API keys yet</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
