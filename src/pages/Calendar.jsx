
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './Calendar.css'
import CountryFlag from '../components/CountryFlag'

const SEASON_ID = 'f1264b37-921f-4fae-83d3-bfa32478e9ca'

const grandPrixInfo = {
 1: { name: 'GP Brasil', country: 'BRASIL', laps: 41 },
  2: { name: 'GP Cataluña', country: 'ESPAÑA', laps: 39 },
  3: { name: 'GP Japón Suzuka', country: 'JAPÓN', laps: 35 },
  4: { name: 'GP Alemania', country: 'ALEMANIA', laps: 34 },
  5: { name: 'GP Japón Fuji', country: 'JAPÓN', laps: 43 },
  6: { name: 'GP Bélgica', country: 'BÉLGICA', laps: 30 },
  7: { name: 'GP Austria', country: 'AUSTRIA', laps: 43 },
  8: { name: 'GP Italia', country: 'ITALIA', laps: 40 },
  9: { name: 'GP Canadá', country: 'CANADÁ', laps: 42 },
  10: { name: 'GP Abu Dhabi', country: 'EMIRATOS ÁRABES', laps: 38 }
}

const divisionOrder = {
  'Liga 3': 1,
  'Liga 2': 2,
  'Liga 1': 3
}

function formatDate(date) {
  if (!date) return 'Fecha pendiente'

  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Mexico_City'
  }).format(new Date(date))
}

function formatTime(date) {
  if (!date) return 'Por confirmar'

  return new Intl.DateTimeFormat('es-MX', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'America/Mexico_City'
  }).format(new Date(date))
}

function formatDateRange(races) {
  const dates = races
    .map(race => race.scheduled_at)
    .filter(Boolean)
    .map(date => new Date(date))
    .sort((a, b) => a - b)

  if (dates.length === 0) return 'Fechas por confirmar'

  const first = formatDate(dates[0])
  const last = formatDate(dates[dates.length - 1])

  return first === last ? first : `${first} – ${last}`
}

function Calendar() {
  const [races, setRaces] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadCalendar() {
      setLoading(true)
      setError('')

      const { data, error } = await supabase
        .from('races')
        .select(`
          id,
          round_number,
          scheduled_at,
          status,
          circuits ( name ),
          divisions ( name )
        `)
        .eq('season_id', SEASON_ID)
        .order('round_number', { ascending: true })

      if (error) {
        console.error('Error cargando calendario:', error)
        setError('No se pudo cargar el calendario: ' + error.message)
      } else {
        setRaces(data || [])
      }

      setLoading(false)
    }

    loadCalendar()
  }, [])

  const weekends = Object.values(
    races.reduce((groups, race) => {
      const round = race.round_number

      if (!groups[round]) {
        groups[round] = {
          round,
          circuit: race.circuits?.name || 'Circuito pendiente',
          races: []
        }
      }

      groups[round].races.push(race)
      return groups
    }, {})
  ).sort((a, b) => a.round - b.round)

  return (
    <section className="content-section calendar-page">

      <div className="calendar-heading">
        <div>
          <span className="section-kicker">
            ORU SUPER FORMULA 2026 · TEMPORADA 09
          </span>

          <h2>10 FECHAS. <span>UNA TEMPORADA.</span></h2>

          <p>
            Calendario oficial de competición · Gran Turismo 7
          </p>
        </div>

        <div className="calendar-total">
          <strong>{weekends.length.toString().padStart(2, '0')}</strong>
          <span>GRANDES PREMIOS</span>
        </div>
      </div>

      {loading ? (
        <div className="calendar-message">
          Cargando calendario...
        </div>
      ) : error ? (
        <div className="calendar-message error">
          {error}
        </div>
      ) : weekends.length === 0 ? (
        <div className="calendar-message">
          Todavía no hay carreras programadas.
        </div>
      ) : (
        <div className="calendar-grid">
          {weekends.map(weekend => {
            const info = grandPrixInfo[weekend.round] || {}

            const orderedRaces = [...weekend.races].sort(
              (a, b) =>
                (divisionOrder[a.divisions?.name] || 99) -
                (divisionOrder[b.divisions?.name] || 99)
            )

            return (
              <article className="calendar-card" key={weekend.round}>

                <div className="calendar-card-header">
                  <span className="calendar-round">
                    R{String(weekend.round).padStart(2, '0')}
                  </span>

                  <span className="calendar-country">
  <CountryFlag country={info.country} size={18} />
  {info.country || 'ORU RACING'}
</span>
                </div>

                <div className="calendar-card-main">
                  <h3>{info.name || `Gran Premio ${weekend.round}`}</h3>

                  <p className="calendar-circuit">
                    {weekend.circuit}
                  </p>

                  <div className="calendar-meta">
                    <span>{formatDateRange(weekend.races)}</span>
                    <span>{info.laps || '—'} vueltas</span>
                  </div>
                </div>

                <div className="calendar-card-footer">
                  <div className="calendar-liga-summary">
                    {orderedRaces.map(race => (
                      <div className="calendar-liga-row" key={race.id}>
                        <strong>{race.divisions?.name || 'División'}</strong>
                        <span>{formatDate(race.scheduled_at)}</span>
                        <b>{formatTime(race.scheduled_at)}</b>
                      </div>
                    ))}
                  </div>

                  <div className="calendar-card-label">
                    <span className="calendar-status-dot" />
                    {orderedRaces.length} divisiones programadas
                  </div>
                </div>

              </article>
            )
          })}
        </div>
      )}

    </section>
  )
}

export default Calendar
