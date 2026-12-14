// Membuat e-tiket PDF langsung di browser (tanpa dialog cetak). jsPDF dan generator QR hanya dimuat saat tombol ditekan,
// jadi tidak menambah ukuran halaman lain. Semua digambar sebagai vektor, termasuk QR, supaya tajam saat dicetak.

const INK = [20, 18, 43]
const MUTED = [91, 88, 120]
const PINK = [255, 107, 134]
const ACCENT = [191, 15, 61] // merah tua untuk teks, lebih terbaca di kertas putih
const YELLOW = [255, 226, 122]

const capital = (s) => s.replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase())

/**
 * data: { code, title, venue, when, studio, seats, kelas: [{name, seats}], name, total, notes: [string] }
 * `when` sudah berbentuk teks, mis. "Senin, 7 Desember · 13:00".
 */
export async function downloadTicketPdf(data) {
  const [{ jsPDF }, QR] = await Promise.all([import('jspdf'), import('qrcode')])
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const qr = (QR.default || QR).create(data.code, { errorCorrectionLevel: 'M' })

  const PAGE_W = 210
  const X = 15
  const CARD_W = 180
  const MAIN_W = 128 // lebar bagian kiri tiket; sisanya adalah stub QR
  const PAD = 8
  const innerW = MAIN_W - PAD * 2

  const fill = (c) => doc.setFillColor(...c)
  const stroke = (c) => doc.setDrawColor(...c)
  const color = (c) => doc.setTextColor(...c)
  const font = (style, size) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
  }

  // ---------- kepala: logo + nama ----------
  const logo = (x, y, s) => {
    const sh = s * 0.085
    fill(INK)
    doc.roundedRect(x + sh, y + sh, s, s, s * 0.3, s * 0.3, 'F')
    fill(PINK)
    stroke(INK)
    doc.setLineWidth(s * 0.055)
    doc.roundedRect(x, y, s, s, s * 0.3, s * 0.3, 'FD')
    const k = (s * 0.56) / 24
    const ox = x + (s - 24 * k) / 2
    const oy = y + (s - 24 * k) / 2 + k * 0.5
    fill(INK)
    ;[
      [5, 2, 14, 11, 3],
      [1.5, 9, 5, 10, 2],
      [17.5, 9, 5, 10, 2],
      [5, 14, 14, 6, 2],
    ].forEach(([a, b, w, h, r]) => doc.roundedRect(ox + a * k, oy + b * k, w * k, h * k, r * k, r * k, 'F'))
  }
  logo(X, 14, 11)
  color(INK)
  font('bold', 20)
  doc.text('KursiKu', X + 14.5, 22.2)
  font('normal', 8.5)
  color(MUTED)
  doc.text('E-Tiket Bioskop', PAGE_W - X, 21.5, { align: 'right' })

  // ---------- isi bagian kiri: dihitung dulu agar tinggi kartu pas ----------
  const ops = []
  let y = 0 // relatif terhadap atas kartu
  const text = (str, size, style, col, dx = 0) => ops.push({ str, size, style, col, y, dx })

  y = PAD + 4
  text('E-TIKET KURSIKU', 8, 'bold', ACCENT)
  // judul film: kecilkan ukuran huruf bila panjang, maksimal 2 baris
  let tSize = 22
  let tLines
  for (; tSize >= 14; tSize -= 2) {
    font('bold', tSize)
    tLines = doc.splitTextToSize(data.title, innerW)
    if (tLines.length <= 2) break
  }
  tLines = tLines.slice(0, 2)
  const tLead = tSize * 0.43
  y += 3 + tLead
  tLines.forEach((l, i) => {
    ops.push({ str: l, size: tSize, style: 'bold', col: INK, y: y + i * tLead, dx: 0 })
  })
  y += (tLines.length - 1) * tLead + (tLines.length > 1 ? 8 : 6)
  if (data.venue) {
    font('bold', 11)
    doc.splitTextToSize(data.venue, innerW).slice(0, 2).forEach((l) => {
      ops.push({ str: l, size: 11, style: 'bold', col: INK, y, dx: 0 })
      y += 5
    })
  }
  ops.push({ str: data.when, size: 9.5, style: 'normal', col: MUTED, y, dx: 0 })
  y += 7
  const dividerY = y
  y += 6

  const colW = innerW / 2
  const left = 0
  const right = colW + 2
  const label = (str, dx) => ops.push({ str, size: 7.5, style: 'normal', col: MUTED, y, dx })
  const block = (dx, str, size, style, col, w) => {
    font(style, size)
    const lines = doc.splitTextToSize(str, w).slice(0, 3)
    lines.forEach((l, i) => ops.push({ str: l, size, style, col, y: y + 5.5 + i * (size * 0.42), dx }))
    return 5.5 + (lines.length - 1) * (size * 0.42)
  }
  // baris 1: kursi | atas nama
  label('KURSI', left)
  label('ATAS NAMA', right)
  const hSeats = block(left, data.seats, 15, 'bold', ACCENT, colW)
  const hName = block(right, data.name, 11.5, 'bold', INK, colW - 2)
  let hExtra = 0
  data.kelas.forEach((g) => {
    font('normal', 7.5)
    const s = doc.splitTextToSize(`${g.name} · ${g.seats.join(', ')}`, colW).slice(0, 2)
    s.forEach((l, i) => ops.push({ str: l, size: 7.5, style: 'normal', col: MUTED, y: y + hSeats + 4.5 + hExtra + i * 3.4, dx: left }))
    hExtra += s.length * 3.4 + 0.8
  })
  y += Math.max(hSeats + 4 + hExtra, hName) + 9
  // baris 2: total | kode booking
  label('TOTAL', left)
  label('KODE BOOKING', right)
  const hTotal = block(left, data.total, 12, 'bold', INK, colW)
  block(right, data.code, 12, 'bold', INK, colW)
  let hNotes = 0
  data.notes.forEach((n) => {
    ops.push({ str: n, size: 7.5, style: 'normal', col: MUTED, y: y + hTotal + 4.2 + hNotes, dx: left })
    hNotes += 3.6
  })
  y += hTotal + 4 + hNotes + PAD

  const CARD_H = Math.max(80, y)
  const CARD_Y = 36
  const R = 4

  // ---------- kartu: bayangan keras, latar putih, stub kuning ----------
  fill(INK)
  doc.roundedRect(X + 1.6, CARD_Y + 1.6, CARD_W, CARD_H, R, R, 'F')
  fill(YELLOW)
  doc.roundedRect(X, CARD_Y, CARD_W, CARD_H, R, R, 'F')
  fill([255, 255, 255])
  doc.roundedRect(X, CARD_Y, MAIN_W + R, CARD_H, R, R, 'F')
  fill(YELLOW)
  doc.rect(X + MAIN_W, CARD_Y, R + 0.5, CARD_H, 'F')
  stroke(INK)
  doc.setLineWidth(0.6)
  doc.roundedRect(X, CARD_Y, CARD_W, CARD_H, R, R, 'S')
  // garis sobekan
  doc.setLineWidth(0.4)
  doc.setLineDashPattern([1.6, 1.4], 0)
  doc.line(X + MAIN_W, CARD_Y + 0.6, X + MAIN_W, CARD_Y + CARD_H - 0.6)
  // pemisah antara info film dan detail
  stroke([170, 166, 190])
  doc.setLineWidth(0.25)
  doc.line(X + PAD, CARD_Y + dividerY, X + MAIN_W - PAD, CARD_Y + dividerY)
  doc.setLineDashPattern([], 0)

  // teks kartu
  ops.forEach((o) => {
    font(o.style, o.size)
    color(o.col)
    doc.text(o.str, X + PAD + o.dx, CARD_Y + o.y)
  })

  // ---------- stub: QR ----------
  const stubW = CARD_W - MAIN_W
  const box = 38
  const bx = X + MAIN_W + (stubW - box) / 2
  const by = CARD_Y + (CARD_H - box) / 2 - 4
  fill(INK)
  doc.roundedRect(bx + 1.2, by + 1.2, box, box, 3, 3, 'F')
  fill([255, 255, 255])
  stroke(INK)
  doc.setLineWidth(0.5)
  doc.roundedRect(bx, by, box, box, 3, 3, 'FD')
  const n = qr.modules.size
  const qrSize = box - 8
  const cell = qrSize / n
  fill(INK)
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (qr.modules.get(c, r)) doc.rect(bx + 4 + c * cell, by + 4 + r * cell, cell + 0.02, cell + 0.02, 'F')
  font('normal', 7.5)
  color(INK)
  doc.text('QR berisi kode booking', X + MAIN_W + stubW / 2, by + box + 6, { align: 'center' })
  font('bold', 8.5)
  doc.text(data.code, X + MAIN_W + stubW / 2, by + box + 11, { align: 'center' })

  // ---------- keterangan di bawah kartu ----------
  let fy = CARD_Y + CARD_H + 14
  font('bold', 10)
  color(INK)
  doc.text('Cara memakai tiket', X, fy)
  font('normal', 9)
  color(MUTED)
  ;[
    'Tunjukkan QR atau kode booking ini kepada petugas di pintu masuk.',
    'Satu kode hanya bisa dipindai satu kali. Jangan bagikan tiket ini ke orang lain.',
    'Simpan file ini atau buka lagi tiketmu kapan saja di menu Riwayat pesanan.',
  ].forEach((t, i) => doc.text(`${i + 1}.  ${t}`, X, fy + 6 + i * 5.5))

  font('normal', 7.5)
  color([140, 137, 165])
  doc.text(`Diunduh dari ${typeof location !== 'undefined' ? location.host : 'KursiKu'}`, X, 287)
  doc.text(new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }), PAGE_W - X, 287, {
    align: 'right',
  })

  doc.setProperties({ title: `E-Tiket KursiKu ${data.code}`, subject: data.title, creator: 'KursiKu' })
  doc.save(`Tiket-KursiKu-${data.code}.pdf`)
}


