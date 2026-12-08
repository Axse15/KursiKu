import { isPremium, sortSeats } from './seats'
import { ROWS, COLS } from './config'

// Nama kelas kursi berbeda di tiap jaringan bioskop (XXI, CGV, Cinépolis, FLIX).
// Harga dua tingkat: baris belakang A-C = premium, baris D-H = reguler (H paling dekat layar, A paling jauh).
// Yang berbeda adalah NAMA dan keterangannya, mengikuti kelas asli jaringan itu.
//
// Jaringan sebuah bioskop dikenali dari namanya (mis. "XXI Dago" -> XXI). Nama yang tidak memuat nama jaringan
// (mis. "KursiKu Central") dibagi ke salah satu jaringan secara tetap berdasarkan namanya, jadi hasilnya selalu sama.
// Untuk memindahkan sebuah bioskop ke jaringan lain cukup ubah namanya di menu admin Bioskop.
//
// Kelas khusus TIDAK ada di semua bioskop (dipilih tetap per bioskop, lihat KHUSUS di bawah):
//  - Paket kursi: kursi yang harus dipilih berbarengan. Berdua = Sweetbox (CGV), Couple Seat (Cinépolis),
//    Platinum Hall / Stellar Hall (FLIX), semuanya di baris A (paling belakang). Berempat = Private Box (CGV), di baris A nomor 3-6.
//    Tiap kursi dalam paket tetap dihitung harga premium, jadi pesanan berdua = 2 kursi dan Private Box = 4 kursi.
//  - Studio khusus: 4DX (CGV, Studio 5) dan Junior (Cinépolis, Studio 4). Seluruh kursi di studio itu memakai nama kelasnya.
export const CHAINS = {
  xxi: {
    label: 'Cinema XXI',
    reguler: { name: 'Regular', desc: 'Kursi standar lipat' },
    premium: [{ name: 'The Premiere', desc: 'Sofa kulit recliner (bisa rebahan), dapat bantal dan selimut' }],
  },
  cgv: {
    label: 'CGV Cinemas',
    reguler: { name: 'Regular', desc: 'Kursi standar' },
    premium: [
      { name: 'Satin', desc: 'Sofa kulit lebih lebar dan agak rebah' },
      { name: 'Gold Class', desc: 'Sofa kulit recliner dengan sandaran kaki' },
      { name: 'Velvet Class', desc: 'Sofa bed empuk, dapat bantal dan selimut' },
    ],
  },
  cinepolis: {
    label: 'Cinépolis',
    reguler: { name: 'Regular', desc: 'Kursi standar' },
    premium: [
      { name: 'Luxe', desc: 'Sofa kulit lebar dengan colokan USB' },
      { name: 'JOMO', desc: 'Bean bag besar untuk santai' },
      { name: 'VIP', desc: 'Sofa kulit recliner mewah, bantal, selimut, dan tablet pesan makan' },
    ],
  },
  flix: {
    label: 'FLIX Cinema',
    reguler: { name: 'Silver Hall', desc: 'Kursi standar' },
    premium: [
      { name: 'Cozy Hall', desc: 'Bean bag santai' },
      { name: 'Luxe Hall', desc: 'Kursi santai agak merebah, dapat selimut' },
      { name: 'Gold Hall', desc: 'Sofa kulit recliner individual dengan colokan USB' },
    ],
  },
}

// dipakai kalau bioskopnya belum diketahui (mis. data belum termuat)
const DEFAULT = {
  label: 'KursiKu',
  reguler: { name: 'Reguler', desc: 'Kursi standar' },
  premium: [{ name: 'Premium', desc: 'Kursi baris belakang, lebih nyaman' }],
}

const KEYS = Object.keys(CHAINS)

// Hash tetap (FNV-1a + pengacakan akhir) supaya pilihan tiap bioskop sama setiap kali dan tidak saling berkaitan
const SALT = 's38'
function hash(text) {
  let h = 2166136261
  for (const ch of SALT) h = Math.imul(h ^ ch.codePointAt(0), 16777619)
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 16
  h = Math.imul(h, 2246822507)
  h ^= h >>> 13
  h = Math.imul(h, 3266489909)
  h ^= h >>> 16
  return h >>> 0
}

const BRAND_KEY = { xxi: 'xxi', cgv: 'cgv', 'cinépolis': 'cinepolis', cinepolis: 'cinepolis', flix: 'flix' }
export function chainKeyOf(cinema) {
  const name = cinema?.name
  if (!name) return null
  // bioskop sungguhan dari peta membawa merek terdeteksi (XXI, CGV, ...); itu paling tepat untuk menentukan jaringan
  const byBrand = BRAND_KEY[String(cinema.brand || '').toLowerCase()]
  if (byBrand) return byBrand
  if (/\bxxi\b/i.test(name)) return 'xxi'
  if (/\bcgv\b/i.test(name)) return 'cgv'
  if (/cin[eé]polis/i.test(name)) return 'cinepolis'
  if (/\bflix\b/i.test(name)) return 'flix'
  if (cinema.real) return null // bioskop sungguhan bermerek lain (mis. Kineforum): pakai nama kelas umum, jangan ditebak
  return KEYS[hash(name) % KEYS.length]
}

const KHUSUS = {
  // per jaringan: peluang (dari hash nama bioskop) sebuah bioskop punya kelas khusus
  cgv: {
    paket: [
      { when: (h) => h % 4 === 0, kind: 'pasangan', name: 'Sweetbox', desc: 'Kursi berdua tanpa sekat tengah, di baris paling belakang' },
      { when: (h) => h % 4 === 1, kind: 'kotak', name: 'Private Box', desc: 'Ruangan khusus untuk 4 orang dengan sofa keluarga' },
    ],
    studio: { when: (h) => h % 3 === 0, studio: 'Studio 5', tag: '4DX', reguler: { name: '4DX', desc: 'Kursi bergerak dan bergetar mengikuti efek film' }, premium: { name: '4DX', desc: 'Kursi bergerak dan bergetar mengikuti efek film' } },
  },
  cinepolis: {
    paket: [{ when: (h) => h % 2 === 0, kind: 'pasangan', name: 'Couple Seat', desc: 'Kursi berdua di baris belakang' }],
    studio: {
      when: (h) => h % 3 === 0,
      studio: 'Studio 4',
      tag: 'Junior',
      reguler: { name: 'Junior (kursi biasa)', desc: 'Studio anak: kursi biasa' },
      premium: { name: 'Junior (bean bag & sofa bed)', desc: 'Studio anak: bean bag dan sofa bed' },
    },
  },
  flix: {
    paket: [
      { when: (h) => h % 3 === 0, kind: 'pasangan', name: 'Platinum Hall', desc: 'Twin sofa recliner untuk berdua, dapat selimut' },
      { when: (h) => h % 3 === 1, kind: 'pasangan', name: 'Stellar Hall', desc: 'Sofa bed luas untuk berdua, dapat bantal dan selimut' },
    ],
  },
}

const BARIS_PAKET = ROWS[0] // baris paling belakang (A); tingkat premium
// kolom dipecah per lorong: pasangan tidak pernah melintasi lorong (1-2 | 3-8 | 9-10)
const PASANGAN = [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]].filter((p) => p[1] <= COLS)
const KOTAK = [3, 4, 5, 6]

function buatPaket(def) {
  const groups = def.kind === 'kotak' ? [KOTAK] : PASANGAN
  return groups.map((cols) => ({
    name: def.name,
    desc: def.desc,
    tier: 'premium',
    seats: cols.map((c) => `${BARIS_PAKET}${c}`),
  }))
}

// Seluruh tata kursi satu bioskop (dan satu studio): nama kelas, paket kursi, penanda studio khusus.
//   { reguler, premium, chain, studioTag, bundles: [{name, desc, tier, seats}], bundleOf(code) }
const cache = new Map()
export function kelasBioskop(cinema, studio = '') {
  const cacheKey = `${cinema?.name || ''}|${studio}`
  const hit = cache.get(cacheKey)
  if (hit) return hit

  const key = chainKeyOf(cinema)
  const c = key ? CHAINS[key] : DEFAULT
  const premium = c.premium[key ? hash(`${cinema.name}|premium`) % c.premium.length : 0]
  const out = { reguler: c.reguler, premium, chain: c.label, studioTag: '', bundles: [] }

  const k = key ? KHUSUS[key] : null
  if (k?.studio && studio === k.studio.studio && k.studio.when(hash(`${cinema.name}|studio`))) {
    out.reguler = k.studio.reguler
    out.premium = k.studio.premium
    out.studioTag = k.studio.tag // di studio khusus tidak ada paket kursi
  } else if (k?.paket) {
    const h = hash(`${cinema.name}|paket`)
    const def = k.paket.find((p) => p.when(h))
    if (def) out.bundles = buatPaket(def)
  }

  const bySeat = new Map()
  for (const b of out.bundles) for (const code of b.seats) bySeat.set(code, b)
  out.bundleOf = (code) => bySeat.get(code) || null
  cache.set(cacheKey, out)
  return out
}

// "Studio 5" -> "Studio 5 · 4DX" untuk studio khusus; selain itu teks studio apa adanya
export function studioLabel(cinema, studio) {
  const tag = kelasBioskop(cinema, studio).studioTag
  return tag ? `${studio} · ${tag}` : studio
}

// Nama tingkat untuk legenda/harga. Kalau kedua tingkat bernama sama (mis. 4DX), dibedakan dengan baris.
export function namaTingkat(layout) {
  if (layout.reguler.name === layout.premium.name) {
    return { reguler: `${layout.reguler.name} (baris D-H)`, premium: `${layout.premium.name} (baris A-C)` }
  }
  return { reguler: layout.reguler.name, premium: layout.premium.name }
}

// Kelas satu kursi: { tier: 'reguler' | 'premium', name, desc, paket?: true }
export function kelasKursi(cinema, code, studio = '') {
  const layout = kelasBioskop(cinema, studio)
  const b = layout.bundleOf(code)
  if (b) return { tier: 'premium', name: b.name, desc: b.desc, paket: true }
  const tier = isPremium(code) ? 'premium' : 'reguler'
  return { tier, ...layout[tier] }
}

// Kursi yang dipilih dikelompokkan per kelas: [{ name, desc, tier, seats: ['F5', 'F6'] }], reguler dulu
export function kelompokKelas(cinema, codes, studio = '') {
  const groups = new Map()
  for (const code of sortSeats(codes)) {
    const k = kelasKursi(cinema, code, studio)
    if (!groups.has(k.name)) groups.set(k.name, { ...k, seats: [] })
    groups.get(k.name).seats.push(code)
  }
  return [...groups.values()].sort((a, b) => (a.tier === b.tier ? 0 : a.tier === 'reguler' ? -1 : 1))
}

// ---------- paket kursi ----------

// Tambahkan seluruh kursi dalam paket untuk tiap kursi paket yang ada di `codes`. Hasilnya terurut.
export function lengkapiPaket(layout, codes) {
  const out = new Set(codes)
  for (const code of codes) {
    const b = layout.bundleOf(code)
    if (b) for (const s of b.seats) out.add(s)
  }
  return sortSeats([...out])
}

// Semua kursi yang tidak bisa dipilih: yang sudah terjual, ditambah pasangan/sisa paket yang kursinya sudah ada yang terjual
// (paket tidak dijual setengah-setengah).
export function kursiTerkunci(layout, taken) {
  const out = new Set(taken)
  for (const b of layout.bundles) if (b.seats.some((s) => taken.has(s))) for (const s of b.seats) out.add(s)
  return out
}

// Semua kursi yang termasuk paket (dikecualikan dari "pilih otomatis kursi terbaik")
export function kursiPaket(layout) {
  return new Set(layout.bundles.flatMap((b) => b.seats))
}

// Benar kalau tiap paket yang tersentuh dipilih lengkap
export function paketLengkap(layout, codes) {
  const set = new Set(codes)
  return codes.every((code) => {
    const b = layout.bundleOf(code)
    return !b || b.seats.every((s) => set.has(s))
  })
}
