import { calendarOf } from '../lib/extra'
import { btnGhost } from './ui'

export default function CalendarButtons(props) {
  const { google, ics } = calendarOf(props)
  function save() {
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `KursiKu-${props.code}.ics`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
  return (
    <section aria-labelledby="kalender" className="nb-flat flex h-full flex-col items-start p-4 sm:p-5 print:hidden">
      <h2 id="kalender" className="font-display text-lg font-extrabold tracking-tight">Pasang pengingat</h2>
      <p className="mt-1 text-sm text-ink-2">Simpan jam tayang ke kalendermu supaya tidak terlewat.</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <a href={google} target="_blank" rel="noopener noreferrer" className={btnGhost}>Google Calendar</a>
        <button type="button" onClick={save} className={btnGhost}>Kalender HP (.ics)</button>
      </div>
    </section>
  )
}
