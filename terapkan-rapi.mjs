// Menyalin berkas hasil rapikan ke proyek KursiKu. Jalankan dari folder proyek (yang ada package.json):
//   node terapkan-rapi.mjs
// Berkas lama dicadangkan dulu ke folder .cadangan-rapi/. Aman dijalankan ulang.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = process.cwd()
if (!fs.existsSync(path.join(root, 'package.json')) || !fs.existsSync(path.join(root, 'src'))) {
  console.error('Jalankan dari folder proyek KursiKu (yang berisi package.json dan folder src).')
  process.exit(1)
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name)
  return e.isDirectory() ? walk(p) : [p]
})
let n = 0
for (const f of walk(path.join(here, 'src'))) {
  const rel = path.relative(here, f)
  const dest = path.join(root, rel)
  const next = fs.readFileSync(f, 'utf8')
  const prev = fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8') : null
  if (prev !== null && prev.replace(/\r\n/g, '\n') === next) continue // sudah sama
  if (prev !== null) {
    const bak = path.join(root, '.cadangan-rapi', rel)
    fs.mkdirSync(path.dirname(bak), { recursive: true })
    if (!fs.existsSync(bak)) fs.writeFileSync(bak, prev)
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  // pertahankan akhir baris CRLF kalau berkas lama memakainya
  fs.writeFileSync(dest, prev && prev.includes('\r\n') ? next.replace(/\n/g, '\r\n') : next)
  console.log('diperbarui:', rel)
  n++
}
console.log(n ? `Selesai: ${n} berkas.` : 'Tidak ada yang perlu diubah.')
