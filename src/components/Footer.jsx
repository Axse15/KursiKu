import { useState } from 'react'
import { Link } from 'react-router-dom'
import { INFO_LINKS, SITE } from '../lib/site'

const ICONS = {
  instagram: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.8" fill="currentColor" stroke="none" />
    </>
  ),
  tiktok: <path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5M14 4c.4 2.4 2 4 4.5 4.2" />,
  youtube: (
    <>
      <rect x="2.8" y="5.5" width="18.4" height="13" rx="4" />
      <path d="m10 9.5 5 2.5-5 2.5z" fill="currentColor" stroke="none" />
    </>
  ),
  x: <path d="M5 5l14 14M19 5 5 19" />,
  facebook: <path d="M14.5 21v-8h2.7l.5-3.2h-3.2V7.9c0-.9.4-1.6 1.7-1.6h1.6V3.5c-.4 0-1.4-.2-2.5-.2-2.6 0-4.1 1.5-4.1 4.2v2.3H8.5V13h2.7v8z" />,
}
const LABEL = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', x: 'X', facebook: 'Facebook' }

// Atribusi wajib dari TMDB. Taruh logo resmi TMDB di public/tmdb-logo.svg (kalau belum ada, logo disembunyikan).
function TmdbCredit() {
  const [noLogo, setNoLogo] = useState(false)
  return (
    <p className="mt-2 flex flex-wrap items-center justify-center gap-2">
      {!noLogo && <img src="/tmdb-logo.svg" alt="TMDB" className="h-3" onError={() => setNoLogo(true)} />}
      <span>This product uses the TMDB API but is not endorsed or certified by TMDB.</span>
    </p>
  )
}

export default function Footer() {
  const social = Object.entries(SITE.social).filter(([, url]) => url)
  const links = SITE.email ? [...INFO_LINKS, { to: '/kontak', label: 'Hubungi kami' }] : INFO_LINKS
  return (
    <footer
      className="border-t-2 border-edge bg-page px-4 pb-28 pt-6 text-sm text-ink-2 print:hidden lg:pb-6"
    >
      <div className="mx-auto max-w-[70rem]">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-ink">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-xl border-2 border-edge bg-accent text-on-accent shadow-nb">
              <svg viewBox="0 0 24 24" className="size-4" fill="currentColor">
                <rect x="5" y="2" width="14" height="11" rx="3" />
                <rect x="1.5" y="9" width="5" height="10" rx="2" />
                <rect x="17.5" y="9" width="5" height="10" rx="2" />
                <rect x="5" y="14" width="14" height="6" rx="2" />
              </svg>
            </span>
            {SITE.name}
          </Link>
          <p className="order-last text-center sm:order-none">{SITE.tagline}</p>
          {social.length > 0 && (
            <ul className="flex items-center gap-2">
              {social.map(([key, url]) => (
                <li key={key}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={LABEL[key]}
                    className="grid size-10 place-items-center rounded-full border-2 border-edge text-ink transition-colors hover:bg-raised"
                  >
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      {ICONS[key]}
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label="Informasi" className="mt-5 border-t border-edge/30 pt-5">
          <ul className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1">
            {links.map((l, i) => (
              <li key={l.to} className="flex items-center">
                {i > 0 && <span aria-hidden="true" className="mr-1 hidden h-4 w-px bg-edge/40 sm:block" />}
                <Link to={l.to} className="flex min-h-10 items-center rounded-lg px-3 font-semibold text-ink hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-3 text-center text-xs text-muted">
          <p>© {new Date().getFullYear()} {SITE.name}. Hak cipta dilindungi.</p>
          <TmdbCredit />
        </div>
      </div>
    </footer>
  )
}
