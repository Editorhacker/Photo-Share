import { Link } from 'react-router-dom'
import { useAuth } from '../authContext.js'
import TopNav, { CameraMark } from '../components/TopNav.jsx'

const shots = {
  portrait: 'https://picsum.photos/seed/photoshare-ridge/760/960',
  wide: 'https://picsum.photos/seed/photoshare-mist/700/500',
  small: 'https://picsum.photos/seed/photoshare-gold/560/420',
}

function Feature({ step, title, body, icon }) {
  return (
    <div className="neu-surface flex flex-col rounded-2xl p-6">
      <div className="neu-well mb-4 flex h-12 w-12 items-center justify-center rounded-xl">
        <svg
          className="h-6 w-6 text-accent"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {icon}
        </svg>
      </div>
      <span className="text-xs font-semibold uppercase tracking-wider text-accent">
        {step}
      </span>
      <h3 className="mt-2 text-lg font-semibold text-heading">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-text-secondary">{body}</p>
    </div>
  )
}

function Landing() {
  const { user } = useAuth()
  const cta = user
    ? { to: '/dashboard', label: 'Open dashboard' }
    : { to: '/register', label: 'Get started' }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <TopNav />

      <section className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-14 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <p
            className="anim-fade-up text-sm font-semibold uppercase tracking-widest text-accent"
            style={{ animationDelay: '60ms' }}
          >
            For working photographers
          </p>
          <h1
            className="anim-fade-up text-4xl font-semibold leading-[1.05] tracking-tight text-heading md:text-6xl"
            style={{ animationDelay: '140ms' }}
          >
            Photo galleries that deliver themselves.
          </h1>
          <p
            className="anim-fade-up max-w-[65ch] text-base leading-relaxed text-text-secondary md:text-lg"
            style={{ animationDelay: '220ms' }}
          >
            Connect your Google Drive, upload the shoot, and send a
            password-free link that expires when the job is done. Your clients
            view the full gallery in a clean, private page — no downloads, no
            back-and-forth.
          </p>
          <div
            className="anim-fade-up flex flex-wrap items-center gap-3 pt-2"
            style={{ animationDelay: '300ms' }}
          >
            <Link
              to={cta.to}
              className="neu-btn-accent rounded-full px-6 py-3 text-base font-medium"
            >
              {user ? 'Open your dashboard' : 'Create a free account'}
            </Link>
            <Link
              to="/login"
              className="neu-btn rounded-full px-6 py-3 text-base font-medium"
            >
              Sign in
            </Link>
          </div>
          <p
            className="anim-fade-up text-sm text-text-secondary"
            style={{ animationDelay: '380ms' }}
          >
            A link per client. An expiry per job. Your photos stay in your
            Drive.
          </p>
        </div>

        <div
          className="anim-fade-up relative h-[420px] md:h-[520px]"
          style={{ animationDelay: '200ms' }}
        >
          <div
            className="animate-float absolute left-0 top-0 w-[62%] overflow-hidden rounded-2xl p-2 neu-surface-sm"
            style={{ '--tilt': '-2deg' }}
          >
            <img
              src={shots.wide}
              alt="Landscape photograph from a client gallery"
              className="aspect-[7/5] w-full rounded-xl object-cover"
            />
          </div>
          <div
            className="animate-float absolute right-0 top-10 w-[52%] overflow-hidden rounded-2xl p-2 neu-surface-sm"
            style={{ '--tilt': '2.5deg', animationDelay: '1.4s' }}
          >
            <img
              src={shots.portrait}
              alt="Portrait photograph from a client gallery"
              className="aspect-[4/5] w-full rounded-xl object-cover"
            />
          </div>
          <div
            className="animate-float absolute bottom-0 left-8 w-[40%] overflow-hidden rounded-2xl p-2 neu-surface-sm"
            style={{ '--tilt': '1deg', animationDelay: '2.2s' }}
          >
            <img
              src={shots.small}
              alt="Golden hour photograph from a client gallery"
              className="aspect-[4/3] w-full rounded-xl object-cover"
            />
          </div>
        </div>
      </section>

      <section className="border-t border-white/40 bg-bg-subtle">
        <div className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
          <div className="mb-14 max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent">
              How it works
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-heading md:text-4xl">
              From shoot to delivery in three steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <Feature
              step="01"
              title="Connect your Drive"
              body="One-time Google authorization. Your photos live in your own Drive — nothing is stored anywhere else."
              icon={
                <>
                  <path d="M17.5 19H5a4 4 0 0 1-.7-7.94 6 6 0 0 1 11.7-1.56A4.5 4.5 0 0 1 17.5 19Z" />
                </>
              }
            />
            <Feature
              step="02"
              title="Upload the shoot"
              body="Drop in your JPEGs. They're compressed and auto-oriented on the way up, ready for clients to view."
              icon={
                <>
                  <path d="M12 3v12" />
                  <path d="m7 8 5-5 5 5" />
                  <path d="M5 21h14" />
                </>
              }
            />
            <Feature
              step="03"
              title="Send a gallery link"
              body="Name your client, set an expiry date, and share the link. It stops working exactly when you said it would."
              icon={
                <>
                  <path d="m10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </>
              }
            />
          </div>
        </div>
      </section>

      <section className="border-t border-white/40">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-20 md:flex-row md:items-center md:px-8 md:py-28">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-heading md:text-4xl">
              Your work, delivered.
            </h2>
            <p className="mt-3 max-w-[55ch] text-base leading-relaxed text-text-secondary">
              No new folder structures to learn. No competing platforms. Just
              the gallery you already shot, sent out under your name.
            </p>
          </div>
          <Link
            to={cta.to}
            className="neu-btn-accent shrink-0 rounded-full px-6 py-3 text-base font-medium"
          >
            {user ? 'Open your dashboard' : 'Create a free account'}
          </Link>
        </div>
      </section>

      <footer className="border-t border-white/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-text-secondary md:flex-row md:px-8">
          <div className="flex items-center gap-2">
            <CameraMark />
            <span className="font-semibold text-heading">PhotoShare</span>
          </div>
          <p>
            &copy; {new Date().getFullYear()} PhotoShare. Built for
            photographers.
          </p>
        </div>
      </footer>
    </div>
  )
}

export default Landing