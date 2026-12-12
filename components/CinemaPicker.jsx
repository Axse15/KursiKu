import { useCinema } from '../lib/cinema'
import { fieldCls } from './ui'
import { SITE } from '../lib/site'

// Tab bioskop berbentuk pil. Yang dipilih terisi warna teks (hitam di tema terang, putih di tema gelap).
function Tab({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-10 rounded-xl border-2 border-edge px-4 text-sm font-bold transition-colors ${
        active ? 'bg-ink text-page' : 'bg-panel text-ink hover:bg-raised'
      }`}
    >
      {children}
    </button>
  )
}

// Sampai segini cabang, pilihannya berupa deretan tab di layar lebar. Lebih banyak dari ini tab jadi berantakan, jadi hanya dropdown.
const MAX_TABS = 6

// Pemilih bioskop. Pilihannya dibagi ke semua halaman lewat CinemaProvider.
export default function CinemaPicker({ className = '' }) {
  const { cinemas, selected, select } = useCinema()
  if (!SITE.showBranches || cinemas.length === 0) return null
  const many = cinemas.length > MAX_TABS
  // dropdown panjang lebih mudah dicari kalau urut nama kota
  const options = many ? [...cinemas].sort((a, b) => a.city.localeCompare(b.city, 'id') || a.name.localeCompare(b.name, 'id')) : cinemas

  return (
    <div className={className}>
      {/* HP (atau banyak cabang): dropdown, hemat tempat. Layar lebar dengan sedikit cabang: deretan tab. */}
      <select
        aria-label="Pilih bioskop"
        value={selected ? String(selected.id) : ''}
        onChange={(e) => select(e.target.value ? e.target.value : null)}
        className={`${fieldCls} ${many ? 'sm:max-w-md' : 'sm:hidden'}`}
      >
        <option value="">Semua bioskop{many ? ` (${cinemas.length} cabang)` : ''}</option>
        {options.map((c) => (
          <option key={c.id} value={String(c.id)}>
            {many ? `${c.city} · ${c.name.replace(/^KursiKu\s+/, '')}` : `${c.name.replace(/^KursiKu\s+/, '')} · ${c.city}`}
          </option>
        ))}
      </select>
      {!many && (
        <div role="group" aria-label="Pilih bioskop" className="hidden flex-wrap gap-2 sm:flex">
          <Tab active={!selected} onClick={() => select(null)}>
            Semua bioskop
          </Tab>
          {cinemas.map((c) => (
            <Tab key={c.id} active={selected?.id === c.id} onClick={() => select(c.id)}>
              {c.name.replace(/^KursiKu\s+/, '')} · {c.city}
            </Tab>
          ))}
        </div>
      )}
      {selected && (
        <p className="mt-2 text-xs text-ink-2">
          {selected.name} · {selected.address}
        </p>
      )}
    </div>
  )
}
