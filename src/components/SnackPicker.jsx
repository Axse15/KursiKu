import { rupiah } from '../lib/config'

const MAX = 10
const step = 'grid size-11 place-items-center rounded-xl border-2 border-edge bg-panel text-xl font-bold hover:bg-raised disabled:opacity-40'

// Makanan dan minuman di halaman bayar. qty = { [id]: jumlah }.
export default function SnackPicker({ menu, qty, onChange }) {
  if (menu.length === 0) return null
  return (
    <fieldset className="nb-flat p-3">
      <legend className="px-1 text-sm font-semibold text-ink-2">Makanan dan minuman (opsional)</legend>
      <ul className="divide-y divide-line">
        {menu.map((s) => {
          const n = qty[s.id] || 0
          return (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 text-sm">
                <span className="block font-bold">{s.name}</span>
                <span className="tnum text-ink-2">{rupiah(s.price)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <button type="button" aria-label={`Kurangi ${s.name}`} disabled={n === 0} onClick={() => onChange({ ...qty, [s.id]: n - 1 })} className={step}>−</button>
                <span aria-live="polite" className="tnum w-7 text-center font-bold">{n}</span>
                <button type="button" aria-label={`Tambah ${s.name}`} disabled={n >= MAX} onClick={() => onChange({ ...qty, [s.id]: n + 1 })} className={step}>+</button>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-1 text-xs text-muted">Ambil di konter dengan menunjukkan e-tiketmu. Promo dan poin hanya memotong harga tiket.</p>
    </fieldset>
  )
}
