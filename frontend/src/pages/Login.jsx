import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../authContext.js'
import TopNav from '../components/TopNav.jsx'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const { login, loading } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    try {
      await login({ email, password })
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <TopNav />
      <div className="flex flex-1 items-center justify-center p-6">
        <form
          onSubmit={handleSubmit}
          className="neu-surface flex w-full max-w-[400px] flex-col gap-2 rounded-2xl p-8"
        >
          <h1 className="text-center text-3xl font-semibold tracking-tight text-heading">
            Welcome back
          </h1>
          <p className="mb-4 text-center text-text-secondary">
            Sign in to your account
          </p>

          <label htmlFor="email" className="mt-2 text-sm text-heading">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            className="neu-input rounded-xl px-3 py-2.5"
          />

          <label htmlFor="password" className="mt-2 text-sm text-heading">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className="neu-input rounded-xl px-3 py-2.5"
          />

          {error && (
            <p className="mt-2 rounded-xl bg-error-soft px-3 py-2 text-sm text-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="neu-btn-accent mt-3 rounded-xl py-3"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>

          <p className="mt-4 text-center text-[15px] text-text-secondary">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-accent">
              Register
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}

export default Login