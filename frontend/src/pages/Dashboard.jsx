import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../authContext.js'
import { connectDrive } from '../api.js'
import CreateFolder from '../components/CreateFolder.jsx'
import ShareModal from '../components/ShareModal.jsx'
import TopNav from '../components/TopNav.jsx'

function Dashboard() {
  const { user, markDriveConnected } = useAuth()
  const [searchParams] = useSearchParams()
  const [connecting, setConnecting] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(
    () => searchParams.get('drive') === 'connected',
  )

  useEffect(() => {
    if (searchParams.get('drive') === 'connected') {
      const timer = setTimeout(() => {
        markDriveConnected()
        setSuccess(true)
        window.history.replaceState({}, '', '/dashboard')
      }, 0)
      return () => clearTimeout(timer)
    }
  }, [searchParams, markDriveConnected])

  const handleConnectDrive = async () => {
    setConnecting(true)
    setError(null)
    try {
      const { url } = await connectDrive()
      window.location.href = url
    } catch (err) {
      setError(err.message)
      setConnecting(false)
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <TopNav />
      {showShareModal && <ShareModal onClose={() => setShowShareModal(false)} />}

      <main className="mx-auto w-full max-w-screen flex-1 px-4 py-10 md:px-8 ">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-sm font-semibold uppercase tracking-widest text-accent">
              Dashboard
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-heading">
              Welcome back, {user?.fullName}
            </h1>
            <p className="mt-1 text-text-secondary">{user?.email}</p>
          </div>

          {user?.googleDriveConnected && (
            <button
              type="button"
              className="neu-btn-accent rounded-full px-5 py-2.5 text-sm font-medium"
              onClick={() => setShowShareModal(true)}
            >
              Create link
            </button>
          )}
        </div>

        {success && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl px-4 py-3 neu-well-sm">
            <span className="h-2 w-2 shrink-0 rounded-full bg-success" />
            <p className="text-sm text-success">
              Google Drive connected successfully.
            </p>
          </div>
        )}
        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl px-4 py-3 neu-well-sm">
            <span className="h-2 w-2 shrink-0 rounded-full bg-error" />
            <p className="text-sm text-error">{error}</p>
          </div>
        )}

        {!user?.googleDriveConnected ? (
          <section className="neu-surface flex flex-col items-start gap-4 rounded-2xl p-8 md:p-10">
            <span className="neu-chip rounded-full px-3 py-1.5 text-sm">
              Google Drive not connected
            </span>
            <h2 className="text-2xl font-semibold tracking-tight text-heading">
              Connect Google Drive to start
            </h2>
            <p className="max-w-[55ch] leading-relaxed text-text-secondary">
              Authorize once and your photos stay in your own Drive. After
              connecting you can create folders, upload shoots, and send
              expiring gallery links to clients.
            </p>
            <button
              type="button"
              className="neu-btn-accent mt-2 rounded-full px-6 py-3"
              onClick={handleConnectDrive}
              disabled={connecting}
            >
              {connecting ? 'Redirecting to Google...' : 'Connect Google Drive'}
            </button>
          </section>
        ) : (
          <section className="neu-surface rounded-2xl p-8 md:p-10">
            <div className="mb-8 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-success" />
                <span className="text-sm text-text-secondary">
                  Google Drive connected
                </span>
              </div>
            </div>
            <CreateFolder />
          </section>
        )}
      </main>
    </div>
  )
}

export default Dashboard