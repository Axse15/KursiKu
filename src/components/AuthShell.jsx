import { Link, useLocation } from 'react-router-dom'

// Bingkai halaman masuk dan daftar, dibuat seperti selembar tiket: kiri sobekan kuning berisi alasan punya akun
// (hanya di layar lebar), kanan formulir, dipisah garis putus dengan dua lekukan. Di HP sobekannya jadi pita di atas formulir.
const DOTS = {
  backgroundImage: 'radial-gradient(color-mix(in srgb, var(--color-edge) 22%, transparent) 1.5px, transparent 1.6px)',
  backgroundSize: '22px 22px',
}
// pola garis ala kode batang di dasar sobekan
const BARCODE = {
  backgroundImage:
    'repeating-linear-gradient(90deg, var(--color-edge) 0 2px, transparent 2px 5px, var(--color-edge) 5px 6px, transparent 6px 10px, var(--color-edge) 10px 13px, transparent 13px 15px, var(--color-edge) 15px 16px, transparent 16px 20px)',
}

const icon = { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
const PERKS = [
  {
    head: 'Tiket tersimpan',
    body: 'Semua pesananmu ada di satu akun, bisa dibuka dari HP atau laptop.',
    svg: (
      <svg {...icon}>
        <path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z" />
        <path d="M14 5v14" strokeDasharray="2 3" />
      </svg>
    ),
  },
  {
    head: 'Poin tiap kursi',
    body: 'Dapat 10 poin per kursi. Kalau sudah banyak, poin bisa ditukar jadi potongan harga.',
    svg: (
      <svg {...icon}>
        <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
      </svg>
    ),
  },
  {
    head: 'Kode promo',
    body: 'Kode promo harian hanya bisa dipakai oleh akun yang sudah masuk.',
    svg: (
      <svg {...icon}>
        <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 8.6a2 2 0 0 1 0 2.8z" />
        <circle cx="7.5" cy="8.5" r="1" fill="currentColor" />
      </svg>
    ),
  },
]

function Logo({ className = '' }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl border-2 border-edge bg-accent text-on-accent shadow-nb ${className}`}>
      <svg viewBox="0 0 24 24" className="size-3/5" fill="currentColor" aria-hidden="true">
        <rect x="5" y="2" width="14" height="11" rx="3" />
        <rect x="1.5" y="9" width="5" height="10" rx="2" />
        <rect x="17.5" y="9" width="5" height="10" rx="2" />
        <rect x="5" y="14" width="14" height="6" rx="2" />
      </svg>
    </span>
  )
}

// dua lekukan di garis sobekan
const Notch = ({ className }) => (
  <span aria-hidden="true" className={`absolute size-5 rounded-full border-2 border-edge bg-page ${className}`} />
)

export default function AuthShell({ title, sub, children, tabs = false }) {
  const { pathname } = useLocation()
  const tab = (to, label) => (
    <Link
      to={to}
      aria-current={pathname === to ? 'page' : undefined}
      className={`flex min-h-11 flex-1 items-center justify-center rounded-lg text-sm font-bold transition-colors ${
        pathname === to ? 'border-2 border-edge bg-ink text-page' : 'border-2 border-transparent text-ink-2 hover:text-ink'
      }`}
    >
      {label}
    </Link>
  )

  return (
    <div className="mx-auto max-w-4xl">
      <div className="nb-card relative overflow-hidden md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* HP: pita kuning di atas formulir */}
        <div className="relative flex items-center gap-3 border-b-2 border-dashed border-edge bg-tile-yellow px-5 py-4 md:hidden" style={DOTS}>
          <Logo className="size-11" />
          <p className="font-display text-lg font-extrabold leading-tight tracking-tight">Satu akun untuk semua tiketmu</p>
          <Notch className="-bottom-[11px] -left-2.5" />
          <Notch className="-bottom-[11px] -right-2.5" />
        </div>

        {/* layar lebar: sobekan kuning di kiri */}
        <aside className="hidden flex-col justify-between gap-8 bg-tile-yellow p-8 md:flex" style={DOTS}>
          <div>
            <Logo className="size-14" />
            <p className="mt-5 font-display text-3xl font-extrabold leading-tight tracking-tight">Satu akun untuk semua tiketmu</p>
            <ul className="mt-7 space-y-5">
              {PERKS.map((p) => (
                <li key={p.head} className="flex gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-edge bg-panel">{p.svg}</span>
                  <span>
                    <span className="block font-bold">{p.head}</span>
                    <span className="block text-sm text-ink-2">{p.body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div aria-hidden="true" className="h-9 opacity-80" style={BARCODE} />
        </aside>

        <section className="relative p-5 sm:p-8 md:border-l-2 md:border-dashed md:border-edge md:p-10">
          <Notch className="-top-2.5 -left-[11px] hidden md:block" />
          <Notch className="-bottom-2.5 -left-[11px] hidden md:block" />

          {tabs && (
            <div role="navigation" aria-label="Masuk atau daftar" className="mb-6 flex gap-1 rounded-xl border-2 border-edge bg-raised p-1">
              {tab('/masuk', 'Masuk')}
              {tab('/daftar', 'Daftar')}
            </div>
          )}
          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{title}</h1>
          {sub && <p className="mt-2 text-sm text-muted">{sub}</p>}
          <div className="mt-6">{children}</div>
        </section>
      </div>
    </div>
  )
}
