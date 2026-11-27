// Menerapkan animasi pembuka + pasang aplikasi ke proyek KursiKu.
// Jalankan dari folder proyek:  node terapkan.mjs
// Aman dijalankan lebih dari sekali (yang sudah terpasang dilewati) dan tidak peduli akhiran baris Windows (CRLF) atau Linux (LF).
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const read = (p) => readFileSync(p, 'utf8')
function edit(path, fn) {
  if (!existsSync(path)) throw new Error(`Tidak menemukan ${path}. Jalankan skrip ini dari folder KursiKu.`)
  const raw = read(path)
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  const txt = raw.replace(/\r\n/g, '\n')
  const out = fn(txt)
  if (out === txt) return console.log(`- ${path}: sudah terpasang, dilewati`)
  writeFileSync(path, out.replace(/\n/g, eol))
  console.log(`- ${path}: diperbarui`)
}
function must(txt, re, label) {
  if (!re.test(txt)) throw new Error(`Bagian "${label}" tidak ditemukan, file ini sudah berbeda dari yang saya kira. Kirim file ini ke Claude.`)
}

edit('index.html', (t) => {
  if (t.includes('manifest.webmanifest')) return t
  must(t, /<meta name="theme-color"[^>]*>/, 'theme-color di index.html')
  return t.replace(
    /(<meta name="theme-color"[^>]*>)/,
    `$1
    <meta name="description" content="Pesan tiket bioskop, pilih kursi terbaik, dan lihat film terlaris dengan KursiKu." />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="KursiKu" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black" />`
  )
})

edit('src/App.jsx', (t) => {
  if (t.includes('components/Splash')) return t
  must(t, /import ThemeToggle from "\.\/components\/ThemeToggle";?/, 'import ThemeToggle')
  must(t, /<ThemeToggle \/>/, '<ThemeToggle />')
  must(t, /<ScanNotifier \/>/, '<ScanNotifier />')
  return t
    .replace(
      /import ThemeToggle from "\.\/components\/ThemeToggle";?/,
      (m) => `${m}\nimport InstallApp from "./components/InstallApp";\nimport Splash from "./components/Splash";`
    )
    .replace(/(\n[ \t]*)<ThemeToggle \/>/, (m, ind) => `${ind}<InstallApp />${m}`)
    .replace(/(\n[ \t]*)<ScanNotifier \/>/, (m, ind) => `${m}${ind}<Splash />`)
})

edit('src/main.jsx', (t) => {
  if (t.includes("serviceWorker")) return t
  return (
    t.replace(/\s*$/, '\n') +
    `
// Service worker hanya dipasang di versi produksi (hasil build), supaya tidak mengganggu \`npm run dev\`.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* gagal mendaftar tidak boleh mengganggu aplikasi */
    })
  })
}
`
  )
})

edit('src/index.css', (t) => {
  if (t.includes('.intro-tile')) return t
  return t.replace(/\s*$/, '\n') + read('splash.css').replace(/\r\n/g, '\n')
})

console.log('\nSelesai. Cek dengan: npm run build')
