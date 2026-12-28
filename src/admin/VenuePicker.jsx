import { useEffect, useMemo, useState } from "react";
import { supabase, unwrap } from "../lib/supabase";
import { cinemaCoords } from "../lib/geo";
import { CITIES, fmtKm, haversineKm, saveRealCinema } from "../lib/nearby";
import { useAsync } from "../lib/useAsync";
import { useRealCinemas } from "../lib/useRealCinemas";
import { ErrorBox, SearchBox, inputCls } from "./kit";

// Bioskop yang sama dengan yang dilihat pembeli (XXI, CGV, ... dari peta), dipilih lewat kota.
// Jadwal dan harganya datang dari cabang terdekat, sama seperti di halaman bioskop pembeli.
export function useVenue(enabled = true) {
  const [city, setCity] = useState("Jakarta");
  const [pick, setPick] = useState(null);
  const info = CITIES.find((c) => c.name === city) || CITIES[0];
  const [real, retry] = useRealCinemas(enabled ? { lat: info.lat, lon: info.lon } : null, 20);
  // bioskop pertama di kota itu langsung terpilih supaya halamannya tidak kosong
  useEffect(() => {
    if (pick || real.status !== "done" || !real.items[0]) return;
    saveRealCinema(real.items[0]);
    setPick(real.items[0]);
  }, [real.status, real.items, pick]);
  const branches = useAsync(() => (enabled ? supabase.from("cinemas").select("*").then(unwrap) : Promise.resolve([])), [enabled]);
  const base = useMemo(() => {
    if (!enabled || !pick) return null;
    let best = null;
    for (const c of branches.data || []) {
      const p = cinemaCoords(c);
      if (!p) continue;
      const d = haversineKm(pick.lat, pick.lon, p.lat, p.lon);
      if (!best || d < best.d) best = { c, d };
    }
    return best?.c || (branches.data || [])[0] || null;
  }, [enabled, pick, branches.data]);
  return { city, setCity: (c) => { setCity(c); setPick(null); }, pick, setPick, real, retry, base };
}

const TONE = { XXI: "bg-tile-yellow", CGV: "bg-tile-pink", "Cinépolis": "bg-tile-blue", Flix: "bg-tile-green" };

export default function VenuePicker({ venue, onPick, id = "bioskop" }) {
  const [q, setQ] = useState("");
  const { city, setCity, pick, real, retry } = venue;
  const list = real.items.filter((b) => !q.trim() || b.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <label htmlFor={`${id}-kota`} className="sr-only">Kota</label>
        <select id={`${id}-kota`} value={city} onChange={(e) => { setQ(""); setCity(e.target.value); }} className={`${inputCls} !w-auto min-w-36 font-bold`}>
          {[...CITIES].sort((a, b) => a.name.localeCompare(b.name, "id")).map((c) => <option key={c.name}>{c.name}</option>)}
        </select>
        <SearchBox id={`${id}-cari`} label="Cari bioskop" value={q} onChange={setQ} placeholder="Cari bioskop" />
      </div>
      {real.status === "loading" && <p role="status" className="mt-3 text-sm text-muted">Mencari XXI, CGV, dan bioskop lain di {city}. Server peta gratis bisa butuh 10-20 detik.</p>}
      {real.status === "error" && <div className="mt-3"><ErrorBox message={real.error} onRetry={retry} /></div>}
      {real.status === "done" && list.length === 0 && <p className="mt-3 text-sm text-muted">{q ? `Tidak ada bioskop bernama "${q}" di ${city}.` : `Tidak ada bioskop tercatat di ${city}. Coba kota lain.`}</p>}
      {list.length > 0 && (
        <ul aria-label="Bioskop" className="mt-3 max-h-[26rem] space-y-1.5 overflow-y-auto pr-1">
          {list.map((b) => {
            const on = pick?.id === b.id;
            return (
              <li key={b.id}>
                <button type="button" aria-pressed={on} onClick={() => onPick(b)} className={`flex min-h-12 w-full items-center gap-3 rounded-xl border-2 px-2.5 py-1.5 text-left text-sm ${on ? "border-edge bg-tile-yellow" : "border-line bg-panel hover:border-line-strong hover:bg-raised/50"}`}>
                  <span aria-hidden="true" className={`grid h-8 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-edge text-[10px] font-extrabold ${TONE[b.brand] || "bg-raised"}`}>{(b.brand || "Lainnya").slice(0, 9)}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-bold">{b.name}</span>{b.address && <span className="block truncate text-xs text-muted">{b.address}</span>}</span>
                  <span className="tnum shrink-0 text-xs text-muted">{fmtKm(b.km)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
