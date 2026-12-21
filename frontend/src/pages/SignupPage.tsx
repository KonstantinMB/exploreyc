import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Helmet } from 'react-helmet-async'
import { KeyRound, AlertCircle, Loader2 } from 'lucide-react'
import axios from 'axios'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { useDevAuth } from '../contexts/DevAuthContext'

export function SignupPage() {
  const navigate = useNavigate()
  const { signup } = useDevAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [company, setCompany] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await signup(email, password, company)
      navigate('/dashboard')
    } catch (err: unknown) {
      const detail = axios.isAxiosError<{ detail?: string }>(err) ? err.response?.data?.detail : undefined
      setError(detail || 'Signup failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Helmet><title>Create a developer account | ExploreYC API</title></Helmet>
      <div className="min-h-screen flex items-center justify-center bg-background p-4 font-sans">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <div className="rounded-xl border border-border bg-card p-8">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[#ff6600]/10 mb-4">
                <KeyRound className="h-7 w-7 text-[var(--w-accent-ink)]" />
              </div>
              <h1 className="text-2xl font-semibold tracking-tight mb-2">Get API access</h1>
              <p className="text-sm text-muted-foreground">
                Free tier: 100 calls/day across the API and MCP. Create an account to get your API key.
              </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Work email</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Company</label>
                <Input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Acme Inc."
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Password</label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  minLength={8}
                  required
                />
              </div>

              {error && (
                <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="submit"
                className="w-full bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]"
                disabled={loading}
              >
                {loading ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creating account…</>) : 'Create account'}
              </Button>
            </form>

            <p className="mt-6 pt-6 border-t border-border text-xs text-muted-foreground text-center">
              Already have an account?{' '}
              <Link to="/login" className="text-[var(--w-accent-ink)] font-medium hover:underline">Log in</Link>
              {' · '}
              <Link to="/api-docs" className="text-[var(--w-accent-ink)] font-medium hover:underline">Read the docs</Link>
            </p>
          </div>
        </motion.div>
      </div>
    </>
  )
}
