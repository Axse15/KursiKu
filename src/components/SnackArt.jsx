import { useState } from 'react'

// Gambar menu makanan. Urutan: foto dari admin (image_url) kalau ada dan berhasil dimuat, kalau tidak ilustrasi buatan sendiri
// yang dipilih dari nama menunya. Warna latarnya tetap pastel di tema gelap supaya gambarnya selalu jelas.
const INK = '#14122b'
const S = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' }

const kernels = [[37, 44, 9], [50, 36, 10], [64, 31, 10], [78, 36, 10], [90, 44, 9], [44, 54, 9], [58, 47, 10], [71, 47, 10], [84, 54, 9]]
function Popcorn({ corn, shade, stripe }) {
  return (
    <>
      {kernels.map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill={corn} {...S} />)}
      {kernels.map(([x, y]) => <path key={`k${x}${y}`} d={`M${x - 3} ${y + 2}q3 3 6 0`} fill="none" stroke={shade} strokeWidth="2.5" strokeLinecap="round" />)}
      <path d="M33 58h62l-8 50H41z" fill="#fff" {...S} />
      <path d="M46 59h9l3 48h-9zM73 59h9l-3 48h-9z" fill={stripe} />
      <path d="M33 58h62l-8 50H41z" fill="none" {...S} />
    </>
  )
}
const Fries = () => (
  <>
    {[[38, 34, -6], [48, 24, -3], [58, 30, 0], [68, 20, 2], [78, 28, 4], [87, 36, 7]].map(([x, y, a]) => (
      <rect key={x} x={x - 5} y={y} width="11" height="52" rx="2.5" fill="#ffc93c" transform={`rotate(${a} ${x} 80)`} {...S} />
    ))}
    <path d="M32 60q32 16 64 0l-7 48H39z" fill="#ff6b86" {...S} />
    <path d="M50 88q14 9 28 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
  </>
)
const Water = () => (
  <>
    <rect x="54" y="16" width="20" height="11" rx="3" fill="#3f8ef7" {...S} />
    <path d="M55 27h18v7q11 5 11 17v50q0 8-8 8H52q-8 0-8-8V51q0-12 11-17z" fill="#dff1ff" {...S} />
    <path d="M44 60h40v24H44z" fill="#3f8ef7" {...S} />
    <path d="M64 65q-6 7-6 10a6 6 0 0 0 12 0q0-3-6-10z" fill="#fff" />
    <path d="M51 48v5M51 92v8" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
  </>
)
function Glass({ drink, ice = '#fff', lemon = false }) {
  return (
    <>
      <path d="M74 44 82 14" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d="M74 44 82 14" fill="none" stroke="#ff6b86" strokeWidth="4" strokeLinecap="round" />
      <path d="M36 34h56l-7 74H43z" fill="#fff" {...S} />
      <path d="M38.5 50h51l-5 55H43.5z" fill={drink} />
      <rect x="47" y="55" width="14" height="14" rx="3" fill={ice} opacity=".75" transform="rotate(-12 54 62)" />
      <rect x="66" y="61" width="13" height="13" rx="3" fill={ice} opacity=".6" transform="rotate(14 72 67)" />
      <path d="M36 34h56l-7 74H43z" fill="none" {...S} />
      {lemon && <><circle cx="37" cy="36" r="14" fill="#ffe27a" {...S} /><path d="M37 26v20M28 31l18 10M46 31 28 41" stroke="#e8a900" strokeWidth="2.5" strokeLinecap="round" /></>}
    </>
  )
}
const Soda = () => (
  <>
    <path d="M66 32 74 10h14" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M66 32 74 10h14" fill="none" stroke="#ffe27a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M36 42h56l-7 66H43z" fill="#ff6b86" {...S} />
    <path d="M39 62h50l-2.5 24H41.5z" fill="#fff" {...S} />
    <circle cx="56" cy="76" r="4" fill="#ff6b86" /><circle cx="66" cy="71" r="3" fill="#ff6b86" /><circle cx="74" cy="78" r="3.5" fill="#ff6b86" />
    <rect x="31" y="31" width="66" height="13" rx="5" fill="#fff" {...S} />
  </>
)
const Coffee = () => (
  <>
    <path d="M50 14q-6 7 0 13t0 11M66 14q-6 7 0 13t0 11" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    <path d="M86 58h7a11 11 0 0 1 0 24h-9" fill="none" stroke={INK} strokeWidth="10" /><path d="M86 58h7a11 11 0 0 1 0 24h-9" fill="none" stroke="#fff" strokeWidth="4" />
    <path d="M30 48h57v32q0 20-20 20H50q-20 0-20-20z" fill="#fff" {...S} /><path d="M34 52h49v8q-24 9-49 0z" fill="#7a4a2b" />
    <path d="M24 107h70" {...S} fill="none" />
  </>
)
const Hotdog = () => (
  <g transform="rotate(-18 64 64)">
    <rect x="18" y="46" width="92" height="38" rx="19" fill="#f2b565" {...S} />
    <rect x="11" y="52" width="106" height="22" rx="11" fill="#d9534f" {...S} />
    <path d="M24 63q8-10 16 0t16 0 16 0 16 0 16 0" fill="none" stroke="#ffe27a" strokeWidth="5" strokeLinecap="round" />
  </g>
)
const Nachos = () => (
  <>
    {[[26, 66, 44, 28, 58, 68], [50, 64, 66, 22, 80, 64], [72, 68, 90, 32, 102, 68]].map((p) => <polygon key={p[0]} points={p.join(' ')} fill="#ffc93c" {...S} />)}
    <path d="M40 52q10 8 18-2t22 2 14 4v14H34z" fill="#ff9f43" {...S} /><circle cx="54" cy="58" r="3.5" fill="#3f9d5a" /><circle cx="80" cy="60" r="3.5" fill="#d9534f" />
    <path d="M20 68h88l-12 34q-2 5-8 5H40q-6 0-8-5z" fill="#b9dcff" {...S} />
  </>
)
const Ice = () => (
  <>
    <path d="M44 62h40l-20 48z" fill="#f2b565" {...S} /><path d="M52 72l18 20M76 72 60 92" stroke="#b97a2e" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="50" cy="52" r="17" fill="#ffc2d4" {...S} /><circle cx="78" cy="52" r="17" fill="#fff3d6" {...S} /><circle cx="64" cy="33" r="17" fill="#8a5a3b" {...S} />
  </>
)
const Tray = () => (
  <>
    <rect x="18" y="84" width="92" height="20" rx="8" fill="#ff6b86" {...S} />
    <path d="M26 84a38 38 0 0 1 76 0z" fill="#fff" {...S} /><circle cx="64" cy="42" r="6" fill="#ffe27a" {...S} /><path d="M40 72q6-13 18-15" fill="none" stroke="#c9c3dd" strokeWidth="4" strokeLinecap="round" />
  </>
)

// urutan penting: yang lebih khusus di atas
const PICK = [
  [/karamel|caramel|cokelat|coklat/, '#ffd0a0', () => <Popcorn corn="#e9a13b" shade="#a8641a" stripe="#8a5a3b" />, /popcorn|jagung/],
  [/popcorn|jagung/, '#ffe27a', () => <Popcorn corn="#fff6dc" shade="#e3b23c" stripe="#ff6b86" />],
  [/kentang|fries/, '#bff0c8', Fries],
  [/hot ?dog|sosis|sandwich|roti/, '#ffc2d4', Hotdog],
  [/nacho|keripik|snack/, '#d8c8ff', Nachos],
  [/es krim|ice cream|gelato/, '#b9dcff', Ice],
  [/kopi|coffee|latte|cokelat panas|cappuccino/, '#ffd0a0', Coffee],
  [/mineral|air putih|water/, '#b9dcff', Water],
  [/lemon|jeruk|orange/, '#bff0c8', () => <Glass drink="#ffb74a" lemon />],
  [/teh|tea/, '#ffd0a0', () => <Glass drink="#c9762f" lemon />],
  [/soda|cola|sprite|fanta|float|minum/, '#d8c8ff', Soda],
]

export default function SnackArt({ name, src = null, className = '' }) {
  const [broken, setBroken] = useState(null)
  const n = String(name || '').toLowerCase()
  const hit = PICK.find(([re, , , also]) => re.test(n) && (!also || also.test(n)))
  const Art = hit?.[2] || Tray
  return (
    <span aria-hidden="true" className={`relative block overflow-hidden ${className}`} style={{ background: hit?.[1] || '#efe9db' }}>
      {src && broken !== src ? (
        <img src={src} alt="" loading="lazy" onError={() => setBroken(src)} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 128 120" className="absolute inset-0 h-full w-full p-[6%]">{Art()}</svg>
      )}
    </span>
  )
}
