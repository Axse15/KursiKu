// Mengganti src/index.css dengan versi yang sudah teruji build. Jalankan dari folder proyek: node pulihkan-css.mjs
// Berkas lama dicadangkan ke .cadangan-rapi/src/index.css dan ringkasan bedanya dicetak.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const dest = path.join(process.cwd(), 'src', 'index.css')
if (!fs.existsSync(dest)) { console.error('Jalankan dari folder proyek KursiKu.'); process.exit(1) }
const norm = (t) => t.replace(/\r\n/g, '\n')
const prev = fs.readFileSync(dest, 'utf8')
const next = fs.readFileSync(path.join(here, 'index.css'), 'utf8')
const a = norm(prev).split('\n'), b = norm(next).split('\n')
const setB = new Set(b), setA = new Set(a)
const onlyMine = a.map((l, i) => [i + 1, l]).filter(([, l]) => l.trim() && !setB.has(l))
console.log(`Berkas lama: ${a.length} baris, versi baru: ${b.length} baris.`)
console.log(`Baris yang hanya ada di berkas lamamu: ${onlyMine.length}`)
for (const [i, l] of onlyMine.slice(0, 25)) console.log(`  ${i}: ${l.slice(0, 110)}`)
const bak = path.join(process.cwd(), '.cadangan-rapi', 'src', 'index.css')
fs.mkdirSync(path.dirname(bak), { recursive: true })
fs.writeFileSync(bak, prev)
fs.writeFileSync(dest, prev.includes('\r\n') ? next.replace(/\n/g, '\r\n') : next)
console.log('index.css diganti. Cadangan: .cadangan-rapi/src/index.css')
