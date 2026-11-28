// Memperbaiki akhir baris ganda (\r\r\n) yang bikin Tailwind gagal membaca index.css.
// Hanya menyentuh berkas yang memang rusak; berkas lain dibiarkan. Jalankan dari folder proyek: node rapikan-eol.mjs
import fs from "node:fs";
import path from "node:path";
const walk = (d) =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
    );
let n = 0;
for (const f of [...walk("src"), "index.html"]) {
  if (!/\.(jsx?|css|html)$/.test(f)) continue;
  const t = fs.readFileSync(f, "utf8");
  if (!/\r\r/.test(t)) continue;
  fs.writeFileSync(f, t.replace(/\r+\n/g, "\r\n").replace(/\r+$/g, ""));
  console.log("diperbaiki:", f);
  n++;
}
console.log(
  n
    ? `Selesai: ${n} berkas.`
    : "Tidak ada akhir baris ganda. Masalahnya di tempat lain, kirim hasil: npm ls tailwindcss",
);
