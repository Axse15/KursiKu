import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Peta OpenStreetMap: cabang KursiKu (merah muda, bisa dipesan) dan bioskop sungguhan sekitar (kuning, hanya info).
// Penanda dibuat dari divIcon supaya tidak bergantung pada gambar bawaan Leaflet (yang rusak di bundler).
const icon = (kind, active) =>
  L.divIcon({
    className: '',
    iconSize: [active ? 34 : 26, active ? 34 : 26],
    iconAnchor: [active ? 17 : 13, active ? 17 : 13],
    html: `<span style="display:grid;place-items:center;width:100%;height:100%;border-radius:999px;border:3px solid #14122b;background:${
      kind === 'kursiku' ? '#ff6b86' : '#ffe27a'
    };box-shadow:2px 2px 0 #14122b;font:800 ${active ? 15 : 12}px system-ui;color:#14122b">${kind === 'kursiku' ? 'K' : ''}</span>`,
  })

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/**
 * markers: [{ id, lat, lon, title, sub, kind: 'kursiku' | 'real', href? }]
 * focusId: id penanda yang diperbesar dan dibuka popup-nya.
 * center: [lat, lon] cadangan kalau tidak ada penanda.
 */
export default function CinemaMap({ markers, focusId = null, center = [-2.5, 118], zoom = 5, label = 'Peta bioskop', className = '' }) {
  const box = useRef(null)
  const map = useRef(null)
  const layer = useRef(null)
  const byId = useRef(new Map())

  useEffect(() => {
    const m = L.map(box.current, { scrollWheelZoom: false, attributionControl: true }).setView(center, zoom)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    return () => {
      m.remove()
      map.current = null
    }
    // peta dibuat sekali; isinya diperbarui oleh efek di bawah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const m = map.current
    if (!m || !layer.current) return
    layer.current.clearLayers()
    byId.current = new Map()
    const pts = []
    for (const k of markers) {
      if (!Number.isFinite(k.lat) || !Number.isFinite(k.lon)) continue
      const mk = L.marker([k.lat, k.lon], { icon: icon(k.kind, k.id === focusId), title: k.title, keyboard: true, zIndexOffset: k.kind === 'kursiku' ? 1000 : 0 })
      const link = k.href
        ? `<br><a href="${esc(k.href)}" target="_blank" rel="noopener noreferrer">Rute di Google Maps</a>`
        : ''
      mk.bindPopup(`<strong>${esc(k.title)}</strong>${k.sub ? `<br>${esc(k.sub)}` : ''}${link}`)
      mk.addTo(layer.current)
      byId.current.set(k.id, mk)
      pts.push([k.lat, k.lon])
    }
    if (focusId && byId.current.has(focusId)) {
      const mk = byId.current.get(focusId)
      m.setView(mk.getLatLng(), Math.max(m.getZoom(), 14))
      mk.openPopup()
    } else if (pts.length > 1) m.fitBounds(pts, { padding: [32, 32], maxZoom: 14 })
    else if (pts.length === 1) m.setView(pts[0], 14)
  }, [markers, focusId])

  return (
    <div
      ref={box}
      role="region"
      aria-label={label}
      className={`nb-flat z-0 h-72 w-full overflow-hidden sm:h-96 ${className}`}
    />
  )
}
