import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead'
import { SITE } from '../lib/site'
import { MAX_SEATS } from '../lib/config'
import { PAY_TTL_MS } from '../lib/payment'
import { MIN_REDEEM, POINTS_PER_SEAT, POINT_VALUE } from '../lib/points'

// Halaman informasi yang ditautkan dari footer. Isinya mengikuti cara kerja aplikasi; angka diambil dari konfigurasi supaya
// tidak melenceng kalau aturannya diubah.
const MENIT = Math.round(PAY_TTL_MS / 60000)

const P = ({ children }) => <p className="mt-2 text-ink-2">{children}</p>
const H = ({ children }) => <h2 className="mt-8 font-display text-xl font-extrabold tracking-tight">{children}</h2>
const UL = ({ items }) => (
  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-ink-2">
    {items.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
)

function Tentang() {
  return (
    <>
      <P>
        {SITE.name} adalah layanan pemesanan tiket bioskop online. Pilih film, bioskop, dan jam tayang, tentukan sendiri kursimu di denah, bayar, lalu tunjukkan kode QR tiketmu di pintu masuk.
      </P>
      <H>Yang bisa kamu lakukan</H>
      <UL
        items={[
          'Melihat film yang sedang tayang dan yang segera hadir, lengkap dengan sinopsis, trailer, dan penanda usia.',
          'Memilih bioskop terdekat dari lokasimu, atau melihat jadwal di tiap cabang.',
          'Memilih kursi langsung di denah. Nama kelas kursi mengikuti bioskopnya.',
          'Memakai kode promo dan menukar poin sebagai potongan harga.',
          'Menyimpan tiket dan riwayat pesanan di akunmu, dengan kode QR untuk dipindai di pintu masuk.',
        ]}
      />
      <H>Sumber data</H>
      <P>Data film, poster, dan sinopsis berasal dari TMDB. Lokasi bioskop sekitar dan peta berasal dari OpenStreetMap.</P>
    </>
  )
}

const FAQ = [
  ['Bagaimana cara memesan tiket?', 'Pilih film, lalu bioskop dan jam tayang, pilih kursi di denah, isi data pemesan, dan bayar. Kamu perlu masuk ke akun untuk memesan.'],
  ['Berapa kursi yang bisa dipesan sekaligus?', `Sampai ${MAX_SEATS} kursi dalam satu pesanan.`],
  ['Apa beda kursi reguler dan premium?', 'Kursi di baris belakang (A sampai C) masuk kelas premium dengan harga lebih tinggi. Nama kelas kursi mengikuti bioskop yang kamu pilih, dan namanya tercantum di tiket.'],
  ['Metode pembayaran apa saja yang tersedia?', 'QRIS, transfer bank atau mobile banking (virtual account), dan e-wallet. Pilih di halaman pembayaran.'],
  ['Berapa lama batas waktu pembayaran?', `${MENIT} menit sejak kode pembayaran dibuat. Kalau waktunya habis, buat kode pembayaran baru. Kursimu ditahan selama 10 menit sejak halaman pembayaran dibuka, jadi orang lain tidak bisa mengambilnya.`],
  ['Bagaimana cara memakai kode promo?', 'Lihat kode yang tersedia di halaman Promo, lalu masukkan di halaman pembayaran. Tiap kode hanya bisa dipakai sekali per akun, hanya terbuka di hari-hari tertentu, dan sebagian punya kuota total sehingga bisa habis.'],
  ['Bagaimana poin bekerja?', `Kamu mendapat ${POINTS_PER_SEAT} poin untuk setiap kursi yang dibeli. 1 poin bernilai Rp${POINT_VALUE} potongan. Poin bisa ditukar mulai ${MIN_REDEEM} poin dan menutup paling banyak setengah dari total pembayaran.`],
  ['Bagaimana cara menunjukkan tiket?', 'Buka tiketmu dari menu Riwayat dan tunjukkan kode QR-nya ke petugas di pintu masuk. Kode QR hanya berlaku sekali pindai.'],
  ['Bisakah pesanan dibatalkan?', 'Bisa, dari halaman tiket, paling lambat 2 jam sebelum film tayang dan selama tiket belum dipindai. Permintaan disetujui admin. Setelah disetujui, kursi dibebaskan dan poin yang kamu pakai dikembalikan.'],
  ['Bisakah ganti jadwal tanpa membatalkan?', 'Bisa sekali per pesanan, paling lambat 2 jam sebelum tayang, untuk film dan bioskop yang sama. Harga kursi baru tidak boleh lebih mahal, dan selisih harga yang lebih murah tidak dikembalikan.'],
  ['Apa itu level member?', 'Level dihitung dari tiket yang kamu beli dalam 12 bulan terakhir: Perak mulai 10 tiket (12 poin per kursi) dan Emas mulai 25 tiket (15 poin per kursi).'],
  ['Kenapa kursi tertentu tidak bisa dipilih?', 'Kursi itu sudah dipesan, sedang dibayar orang lain, ditutup sementara, atau bagian dari paket kursi (mis. kursi berdua dan box) yang harus dipilih bersamaan.'],
]

function Faq() {
  return (
    <div className="mt-4 space-y-3">
      {FAQ.map(([q, a]) => (
        <details key={q} className="nb-flat group p-4">
          <summary className="cursor-pointer list-none font-bold marker:content-none">
            <span className="flex items-center justify-between gap-3">
              {q}
              <span aria-hidden="true" className="text-xl leading-none transition-transform group-open:rotate-45">+</span>
            </span>
          </summary>
          <p className="mt-2 text-ink-2">{a}</p>
        </details>
      ))}
    </div>
  )
}

function Syarat() {
  return (
    <>
      <P>Dengan memakai {SITE.name}, kamu menyetujui syarat berikut. Kalau tidak setuju, mohon jangan memakai layanan ini.</P>
      <H>Akun</H>
      <P>Untuk memesan, kamu perlu akun (email dan kata sandi, atau masuk dengan Google). Kamu bertanggung jawab atas aktivitas di akunmu, jadi jaga kerahasiaan kata sandi.</P>
      <H>Pemesanan dan pembayaran</H>
      <UL
        items={[
          `Satu pesanan maksimal ${MAX_SEATS} kursi.`,
          'Harga mengikuti jadwal dan kelas kursi. Diskon film harian, kode promo, dan poin dapat mengurangi total yang dibayar.',
          `Pembayaran harus selesai dalam ${MENIT} menit sejak kode pembayaran dibuat. Kursi dipastikan saat pembayaran berhasil.`,
          'Pastikan film, bioskop, jam, dan kursi sudah benar sebelum membayar.',
        ]}
      />
      <H>Tiket</H>
      <P>Tiap pesanan punya satu kode QR yang hanya berlaku sekali pindai di pintu masuk. Jangan membagikan kode tiketmu kepada orang yang tidak kamu kenal.</P>
      <H>Pembatalan</H>
      <P>Pembatalan dapat diajukan dari halaman tiket paling lambat 2 jam sebelum film tayang dan hanya jika tiket belum dipindai. Permintaan ditinjau dan disetujui admin. Pesanan yang dibatalkan membebaskan kursi dan mengembalikan poin yang dipakai.</P>
      <H>Promo dan poin</H>
      <UL
        items={[
          'Tiap kode promo hanya bisa dipakai sekali per akun, hanya berlaku di hari-hari tertentu, dan bisa memiliki kuota total.',
          'Kode yang sudah dipakai akunmu tidak bisa dipakai lagi, termasuk bila pesanannya kemudian dibatalkan.',
          'Poin tidak dapat dicairkan menjadi uang dan hanya dipakai sebagai potongan harga di layanan ini.',
          `${SITE.name} dapat mengubah atau menghentikan promo dan aturan poin kapan saja untuk pesanan berikutnya.`,
        ]}
      />
      <H>Penggunaan yang wajar</H>
      <P>Dilarang mengganggu layanan, mengakses akun orang lain, atau memakai program otomatis untuk memesan kursi atau memakai promo.</P>
      <H>Perubahan syarat</H>
      <P>Syarat ini dapat diperbarui. Versi terbaru selalu ada di halaman ini dan berlaku sejak dipublikasikan.</P>
      <p className="mt-6 text-xs text-muted">Terakhir diperbarui: Desember 2026</p>
    </>
  )
}

function Privasi() {
  return (
    <>
      <P>Halaman ini menjelaskan data apa yang dikumpulkan {SITE.name}, untuk apa, dan siapa saja yang ikut memprosesnya.</P>
      <H>Data yang disimpan</H>
      <UL
        items={[
          'Akun: alamat email, nama tampilan, dan foto profil bila kamu menambahkannya. Jika masuk dengan Google, kami menerima email dan nama dari akun Google-mu.',
          'Pesanan: nama pemesan, film, jadwal, kursi, kode promo yang dipakai, dan poin yang didapat atau ditukar.',
          'Preferensi: misalnya bioskop favorit dan tema tampilan.',
        ]}
      />
      <H>Lokasi</H>
      <P>
        Lokasimu hanya dipakai kalau kamu mengizinkannya, untuk mencari bioskop terdekat. Koordinat dibulatkan lebih dulu, lalu dikirim ke layanan peta OpenStreetMap hanya untuk pencarian itu. {SITE.name} tidak menyimpannya.
      </P>
      <H>Penyimpanan di perangkatmu</H>
      <P>Aplikasi menyimpan sesi masuk, pilihan tema, dan pilihan bioskop di peramban (penyimpanan lokal) agar kamu tidak perlu mengulang pengaturan. Kami tidak memakai pelacak iklan.</P>
      <H>Pihak ketiga</H>
      <UL
        items={[
          'Supabase: penyimpanan basis data dan autentikasi akun.',
          'Google: bila kamu memilih masuk dengan Google.',
          'TMDB: data film, poster, dan sinopsis.',
          'OpenStreetMap: peta dan lokasi bioskop sekitar.',
        ]}
      />
      <H>Kendali atas datamu</H>
      <P>
        Nama dan preferensi bisa kamu ubah di halaman <Link to="/profil" className="font-semibold text-accent-ink underline">Profil</Link>. Riwayat pesanan tersimpan di akunmu agar tiket dan poin tetap bisa diperiksa. Akunmu bisa dihapus permanen di bagian bawah halaman Profil; pesanan lama tetap disimpan tanpa nama.
        {SITE.email && (
          <>
            {' '}Untuk permintaan lain terkait datamu, hubungi <a className="font-semibold text-accent-ink underline" href={`mailto:${SITE.email}`}>{SITE.email}</a>.
          </>
        )}
      </P>
      <p className="mt-6 text-xs text-muted">Terakhir diperbarui: Desember 2026</p>
    </>
  )
}

function Kontak() {
  return (
    <>
      <P>Ada pertanyaan, kendala pemesanan, atau masukan? Tulis ke kami lewat email.</P>
      <p className="mt-4">
        <a href={`mailto:${SITE.email}`} className="font-display text-xl font-extrabold text-accent-ink underline">
          {SITE.email}
        </a>
      </p>
      <P>
        Sertakan kode pesanan (tertera di tiketmu) kalau pertanyaanmu soal pesanan tertentu. Sebelum menulis, jawabannya mungkin sudah ada di <Link to="/faq" className="font-semibold text-accent-ink underline">FAQ</Link>.
      </P>
    </>
  )
}

const PAGES = {
  tentang: { title: 'Tentang kami', sub: 'Layanan pemesanan tiket bioskop online.', tone: 'yellow', Body: Tentang },
  faq: { title: 'Pertanyaan umum', sub: 'Jawaban singkat seputar pemesanan, pembayaran, dan tiket.', tone: 'blue', Body: Faq },
  syarat: { title: 'Syarat penggunaan', sub: null, tone: 'yellow', Body: Syarat },
  privasi: { title: 'Kebijakan privasi', sub: null, tone: 'blue', Body: Privasi },
  kontak: { title: 'Hubungi kami', sub: null, tone: 'yellow', Body: Kontak },
}

export default function Info({ page }) {
  const p = PAGES[page]
  const Body = p.Body
  const links = [['/faq', 'Pertanyaan umum'], ['/bantuan', 'Pusat bantuan'], ['/tentang', 'Tentang kami'], ['/syarat', 'Syarat penggunaan'], ['/privasi', 'Kebijakan privasi'], ...(SITE.email ? [['/kontak', 'Hubungi kami']] : [])]
  return (
    <div>
      <PageHead id="info-judul" title={p.title} sub={p.sub} tone={p.tone} />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        <nav aria-label="Halaman informasi" className="min-w-0 lg:sticky lg:top-24">
          <ul className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:px-0">
            {links.map(([to, label]) => (
              <li key={to} className="shrink-0">
                <Link to={to} aria-current={to === `/${page}` ? 'page' : undefined} className={`flex min-h-11 items-center rounded-xl border-2 px-4 text-sm font-bold ${to === `/${page}` ? 'border-edge bg-ink text-page' : 'border-edge bg-panel hover:bg-raised lg:border-transparent lg:bg-transparent'}`}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <section aria-labelledby="info-judul" className="min-w-0 max-w-3xl">
          <Body />
        </section>
      </div>
    </div>
  )
}
