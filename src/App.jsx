
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import SeasonLayout from './components/SeasonLayout'
import Teams from './pages/teams'
import Drivers from './pages/drivers'
import Classifications from './pages/classifications'

function PlaceholderPage({ title, description }) {
  return (
    <section className="content-section">
      <div className="section-heading">
        <div>
          <span className="section-kicker">ORU SUPER FORMULA 2026</span>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
    </section>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />

        <Route
          path="/campeonatos"
          element={
            <PlaceholderPage
              title="Campeonatos."
              description="Historial de competiciones de ORU Racing Team."
            />
          }
        />

        <Route path="/noticias" element={<PlaceholderPage title="Noticias." description="Actualidad de ORU Racing Team." />} />
        <Route path="/transmisiones" element={<PlaceholderPage title="Transmisiones." description="Sigue nuestras competiciones." />} />

        <Route path="/temporadas/9" element={<SeasonLayout />}>
          <Route index element={<PlaceholderPage title="General." description="Bienvenido a la Temporada 9 de ORU Racing Team." />} />

          <Route path="equipos" element={<Teams />} />

          <Route path="clasificaciones" element={<Classifications />} />

          <Route path="pilotos" element={<Drivers />} />

          <Route path="calendario" element={<PlaceholderPage title="Calendario." description="Circuitos y fechas de competición." />} />

          <Route path="resultados" element={<PlaceholderPage title="Resultados." description="Resultados oficiales de las carreras." />} />

          <Route path="reglamento" element={<PlaceholderPage title="Reglamento." description="Normativa deportiva de la temporada." />} />

          <Route path="estadisticas" element={<PlaceholderPage title="Estadísticas." description="Estadísticas de la competición." />} />
        </Route>

        <Route
          path="*"
          element={<PlaceholderPage title="Página no encontrada." description="La dirección no existe." />}
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App
