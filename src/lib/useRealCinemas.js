import { useCallback, useEffect, useState } from 'react'
import { fetchNearby } from './nearby'

// Bioskop sungguhan (XXI, CGV, ...) di sekitar satu titik. Dimuat otomatis begitu titik/radius ada atau berubah.
// Hasil lama dibuang saat titik berganti supaya daftar kota sebelumnya tidak sempat tampil di kota baru.
export function useRealCinemas(origin, radius) {
  const [state, setState] = useState({ status: 'idle', items: [], error: '' })
  const [tick, setTick] = useState(0)
  const lat = origin?.lat
  const lon = origin?.lon

  useEffect(() => {
    if (lat == null || lon == null) return undefined
    const ctrl = new AbortController()
    setState({ status: 'loading', items: [], error: '' })
    fetchNearby(lat, lon, radius, { signal: ctrl.signal })
      .then(({ items }) => setState({ status: 'done', items, error: '' }))
      .catch((e) => {
        if (e.name === 'AbortError') return
        setState({ status: 'error', items: [], error: e.message })
      })
    return () => ctrl.abort()
  }, [lat, lon, radius, tick])

  const retry = useCallback(() => setTick((t) => t + 1), [])
  return [state, retry]
}
