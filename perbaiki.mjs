// Perbaikan animasi pembuka: tampil juga saat "kurangi gerakan" aktif (mis. animasi Windows dimatikan)
// dan saat konfigurasi Supabase belum diisi. Jalankan dari folder proyek:  node perbaiki.mjs
// Aman dijalankan berulang dan tidak peduli akhiran baris Windows (CRLF).
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

function edit(path, fn) {
  if (!existsSync(path)) throw new Error(`Tidak menemukan ${path}. Jalankan skrip ini dari folder KursiKu.`)
  const raw = readFileSync(path, 'utf8')
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  const txt = raw.replace(/\r\n/g, '\n')
  const out = fn(txt)
  if (out === txt) return console.log(`- ${path}: sudah benar, dilewati`)
  writeFileSync(path, out.replace(/\n/g, eol))
  console.log(`- ${path}: diperbarui`)
}

// Splash dipindah dari App.jsx ke main.jsx, supaya tidak ikut hilang di layar peringatan konfigurasi.
edit('src/App.jsx', (t) =>
  t.replace(/\nimport Splash from "\.\/components\/Splash";?/, '').replace(/\n[ \t]*<Splash \/>/, '')
)

edit('src/main.jsx', (t) => {
  if (t.includes('components/Splash')) return t
  if (!/import App from '\.\/App\.jsx'/.test(t) || !/\n([ \t]*)<App \/>/.test(t))
    throw new Error('main.jsx berbeda dari yang saya kira. Kirim isi main.jsx ke Claude.')
  return t
    .replace(/(import App from '\.\/App\.jsx'[;]?)/, "$1\nimport Splash from './components/Splash.jsx'")
    .replace(/\n([ \t]*)<App \/>/, (m, ind) => `${m}\n${ind}<Splash />`)
})

edit('src/index.css', (t) => {
  if (t.includes('.intro *')) return t
  return (
    t.replace(/\s*$/, '\n') +
    `
/* Gerak dikurangi: pembuka tetap tampil tetapi diam, jadi semua jeda animasi dibuang supaya langsung terlihat utuh. */
@media (prefers-reduced-motion: reduce) {
  .intro,
  .intro * {
    animation-delay: 0s !important;
  }
}
`
  )
})

console.log('\nSelesai (Splash.jsx sudah diganti oleh zip). Cek dengan: npm run build')
