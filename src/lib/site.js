// Data situs untuk footer dan halaman informasi. Ubah di sini; footer menyesuaikan sendiri.
export const SITE = {
  name: 'KursiKu',
  tagline: 'Nonton tanpa ribet, kursi terbaik kami carikan.',
  // Alamat email bantuan. Kosong = tautan "Hubungi kami" tidak ditampilkan.
  email: '',
  // Akun media sosial (alamat lengkap, mis. https://www.instagram.com/akunmu). Kosong = ikonnya tidak ditampilkan.
  social: { instagram: '', tiktok: '', youtube: '', x: '', facebook: '' },
  // Tampilkan cabang KursiKu ("KursiKu Central", dst) di halaman Bioskop dan petanya.
  // false = hanya bioskop sungguhan (XXI, CGV, ...) yang tampil. Datanya tetap ada karena jadwal dan harga bioskop sungguhan
  // mengikuti cabang KursiKu terdekat. Ubah ke true untuk menampilkannya lagi.
  showBranches: false,
}

export const INFO_LINKS = [
  { to: '/tentang', label: 'Tentang kami' },
  { to: '/faq', label: 'FAQ' },
  { to: '/bantuan', label: 'Pusat bantuan' },
  { to: '/syarat', label: 'Syarat penggunaan' },
  { to: '/privasi', label: 'Kebijakan privasi' },
]
