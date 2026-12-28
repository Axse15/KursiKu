import { rupiah } from '../lib/config'
import SnackArt from './SnackArt'

const MAX = 10
const step = 'grid size-11 shrink-0 place-items-center text-xl font-bold hover:bg-raised disabled:opacity-40'

// Makanan dan minuman di halaman bayar, berupa kartu bergambar. qty = { [id]: jumlah }.
export default function SnackPicker({ menu, qty, onChange }) {
  if (menu.length === 0) return null
  return (
    <fieldset className="nb-card p-4 sm:p-5">
      <legend className="contents">
        <span className="block font-display text-xl font-extrabold tracking-tight">Makanan dan minuman</span>
      </legend>
      <p className="mt-1 text-sm text-muted">Boleh dilewati. Ambil di konter dengan menunjukkan e-tiketmu.</p>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {menu.map((s) => {
          const n = qty[s.id] || 0
          const set = (v) => onChange({ ...qty, [s.id]: v })
          return (
            <li key={s.id} className={`flex flex-col overflow-hidden rounded-xl border-2 border-edge bg-panel ${n > 0 ? 'shadow-nb' : ''}`}>
              <SnackArt name={s.name} src={s.image_url} className="aspect-[4/3] w-full border-b-2 border-edge" />
              <span className="flex flex-1 flex-col p-2.5 sm:p-3">
                <span className="text-sm font-bold leading-snug">{s.name}</span>
                <span className="tnum mt-0.5 text-sm text-ink-2">{rupiah(s.price)}</span>
                <span className="mt-auto pt-2.5">
                  {n === 0 ? (
                    <button type="button" aria-label={`Tambah ${s.name}`} onClick={() => set(1)} className="min-h-11 w-full rounded-lg border-2 border-edge bg-panel text-sm font-bold hover:bg-tile-yellow">
                      Tambah
                    </button>
                  ) : (
                    <span className="flex items-center justify-between overflow-hidden rounded-lg border-2 border-edge bg-tile-yellow">
                      <button type="button" aria-label={`Kurangi ${s.name}`} onClick={() => set(n - 1)} className={step}>−</button>
                      <span aria-live="polite" className="tnum font-bold">{n}</span>
                      <button type="button" aria-label={`Tambah ${s.name}`} disabled={n >= MAX} onClick={() => set(n + 1)} className={step}>+</button>
                    </span>
                  )}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}
