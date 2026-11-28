// Menyalin berkas animasi pembuka + ikon baru ke proyek KursiKu. Jalankan dari folder proyek: node terapkan-animasi.mjs
// Berkas lama dicadangkan ke .cadangan-rapi/. Aman dijalankan ulang.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const root = process.cwd()
if (!fs.existsSync(path.join(root, 'package.json'))) { console.error('Jalankan dari folder proyek KursiKu.'); process.exit(1) }
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
let n = 0
for (const top of ['src', 'public']) {
  if (!fs.existsSync(path.join(here, top))) continue
  for (const f of walk(path.join(here, top))) {
    const rel = path.relative(here, f)
    const dest = path.join(root, rel)
    const isText = /\.(jsx?|css|mjs)$/.test(f)
    const next = fs.readFileSync(f)
    const prev = fs.existsSync(dest) ? fs.readFileSync(dest) : null
    const same = prev && (isText ? prev.toString('utf8').replace(/\r\n/g, '\n') === next.toString('utf8') : prev.equals(next))
    if (same) continue
    if (prev) {
      const bak = path.join(root, '.cadangan-rapi', rel)
      fs.mkdirSync(path.dirname(bak), { recursive: true })
      if (!fs.existsSync(bak)) fs.writeFileSync(bak, prev)
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    const crlf = isText && prev && prev.toString('utf8').includes('\r\n')
    fs.writeFileSync(dest, crlf ? next.toString('utf8').replace(/\n/g, '\r\n') : next)
    console.log('diperbarui:', rel)
    n++
  }
}
console.log(n ? `Selesai: ${n} berkas.` : 'Tidak ada yang perlu diubah.')
