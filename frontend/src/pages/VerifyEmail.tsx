import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, X, Loader2 } from 'lucide-react';
import { api } from '../lib/api';

export function VerifyEmail() {
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token'));
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState(token ? '' : 'Invalid verification link');

  useEffect(() => {
    if (!token) return;

    api
      .get(`/api/verify-email/${token}`)
      .then((res) => {
        if (res.data.success) {
          setStatus('success');
          setMessage('Email verified! You\'ll receive your first digest soon.');
        } else {
          setStatus('error');
          setMessage('Verification failed');
        }
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.response?.data?.detail || 'Verification failed. The link may have expired.');
      });
  }, [token]);

  return (
    <div className="min-h-[70vh] bg-background font-sans flex items-center justify-center p-4">
      <motion.div
        className="max-w-md w-full rounded-xl border border-border bg-card p-8 text-center"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {status === 'loading' && (
          <>
            <Loader2 className="h-10 w-10 text-[var(--w-accent-ink)] animate-spin mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">Verifying your email…</p>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="w-14 h-14 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-4">
              <Check className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground mb-2">
              You&apos;re all set!
            </h1>
            <p className="text-sm text-muted-foreground mb-6">{message}</p>
            <Link
              to="/"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030] transition-colors"
            >
              Explore companies →
            </Link>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="w-14 h-14 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive flex items-center justify-center mx-auto mb-4">
              <X className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground mb-2">
              Verification failed
            </h1>
            <p className="text-sm text-muted-foreground mb-6">{message}</p>
            <Link
              to="/"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030] transition-colors"
            >
              Back to home
            </Link>
          </>
        )}
      </motion.div>
    </div>
  );
}
