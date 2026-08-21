import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../authContext.js'

export function CameraMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6 text-accent"
      aria-hidden="true"
    >
      <path d="M4 8h2l2-3h8l2 3h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  )
}

function TopNav() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const isGallery = pathname.startsWith('/share')

  return (
    <header className="sticky top-0 z-20 border-b border-white/40 bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <CameraMark />
          <span className="text-lg font-semibold tracking-tight text-heading">
            PhotoShare
          </span>
        </Link>

        {!isGallery && (
          <nav className="flex items-center gap-2">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  className="neu-btn rounded-full px-4 py-2 text-sm font-medium"
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="neu-btn rounded-full px-4 py-2 text-sm font-medium"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="neu-btn rounded-full px-4 py-2 text-sm font-medium"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="neu-btn-accent rounded-full px-4 py-2 text-sm font-medium"
                >
                  Get started
                </Link>
              </>
            )}
          </nav>
        )}
      </div>
    </header>
  )
}

export default TopNav