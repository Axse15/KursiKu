import { isPremium, sortSeats } from './seats'

// Nama kelas kursi berbeda di tiap jaringan bioskop (XXI, CGV, Cinépolis, FLIX).
// Harga tetap dua tingkat seperti sebelumnya: baris A-E = tingkat reguler, baris F-H = tingkat premium.
// Yang berbeda adalah NAMA dan keterangannya, mengikuti kelas asli jaringan itu.
//
// Jaringan sebuah bioskop dikenali dari namanya (mis. "XXI Dago" -> XXI). Nama yang tidak memuat nama jaringan
// (mis. "KursiKu Central") dibagi ke salah satu jaringan secara tetap berdasarkan namanya, jadi hasilnya selalu sama.
// Untuk memindahkan sebuah bioskop ke jaringan lain cukup ubah namanya di menu admin Bioskop.
//
// Kelas yang sengaja TIDAK dipakai karena tidak cocok dengan denah satu kursi per kotak:
// Sweetbox / Twin sofa / Stellar (kursi berdua), 4DX (format studio), Private Box (satu ruangan), Junior (studio anak).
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

function hash(text) {
  let h = 0
  for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) >>> 0
  return h
}

export function chainKeyOf(cinema) {
  const name = cinema?.name
  if (!name) return null
  if (/\bxxi\b/i.test(name)) return 'xxi'
  if (/\bcgv\b/i.test(name)) return 'cgv'
  if (/cin[eé]polis/i.test(name)) return 'cinepolis'
  if (/\bflix\b/i.test(name)) return 'flix'
  return KEYS[hash(name) % KEYS.length]
}

// { reguler: {name, desc}, premium: {name, desc}, chain: 'CGV Cinemas' } untuk satu bioskop
export function kelasBioskop(cinema) {
  const key = chainKeyOf(cinema)
  const c = key ? CHAINS[key] : DEFAULT
  const premium = c.premium[key ? hash(`${cinema.name}|premium`) % c.premium.length : 0]
  return { reguler: c.reguler, premium, chain: c.label }
}

// Kelas satu kursi: { tier: 'reguler' | 'premium', name, desc }
export function kelasKursi(cinema, code) {
  const tier = isPremium(code) ? 'premium' : 'reguler'
  return { tier, ...kelasBioskop(cinema)[tier] }
}

// Kursi yang dipilih dikelompokkan per kelas: [{ name, desc, tier, seats: ['F5', 'F6'] }], reguler dulu
export function kelompokKelas(cinema, codes) {
  const groups = new Map()
  for (const code of sortSeats(codes)) {
    const k = kelasKursi(cinema, code)
    if (!groups.has(k.name)) groups.set(k.name, { ...k, seats: [] })
    groups.get(k.name).seats.push(code)
  }
  return [...groups.values()].sort((a, b) => (a.tier === b.tier ? 0 : a.tier === 'reguler' ? -1 : 1))
}
