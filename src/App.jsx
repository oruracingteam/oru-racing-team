
import { BrowserRouter, Routes, Route } from 'react-router-dom'

import Home from './pages/Home'
import SeasonLayout from './components/SeasonLayout'
import Teams from './pages/teams'
import Drivers from './pages/drivers'
import Classifications from './pages/classifications'
import News from './pages/News'
import Championships from './pages/Championships'
import SeasonStandings from './components/SeasonStandings'
import MiCuenta from './pages/MiCuenta'
import AdminRequests from './pages/AdminRequests'
import SiteLayout from './components/SiteLayout'
import DriverProfile from './pages/DriverProfile'
import AdminPilots from './pages/AdminPilots'
import AdminUsers from './pages/AdminUsers'
import Calendar from './pages/Calendar'
import AdminResults from './pages/AdminResults'
import AdminResultsS10 from './pages/AdminResultsS10'
import AdminChampions from './pages/AdminChampions'
import Palmares from './pages/Palmares'
import NewsDetail from './pages/NewsDetail'
import AdminNews from './pages/AdminNews'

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
        {/* Estructura global: encabezado y pie de página */}
        <Route element={<SiteLayout />}>

          <Route index element={<Home />} />

          <Route path="mi-cuenta" element={<MiCuenta />} />

          <Route path="admin/solicitudes" element={<AdminRequests />} />

          <Route path="campeonatos" element={<Championships />} />

          <Route path="noticias" element={<News />} />

          <Route path="noticias/:id" element={<NewsDetail />} />
          
          <Route path="pilotos/:id" element={<DriverProfile />} />

          <Route path="admin/pilotos" element={<AdminPilots />} />

          <Route path="admin/campeones" element={<AdminChampions />} />

          <Route path="admin/usuarios" element={<AdminUsers />} />

          <Route path="admin/resultados" element={<AdminResults />} />

          <Route path="admin/resultados/10" element={<AdminResultsS10 />} />

          <Route path="admin/campeones" element={<AdminChampions />} />

          <Route path="palmares" element={<Palmares />} />
          
          <Route path="admin/noticias" element={<AdminNews />} />
          

          

        

          


          <Route
            path="transmisiones"
            element={
              <PlaceholderPage
                title="Transmisiones."
                description="Sigue nuestras competiciones."
              />
            }
          />

          {/* Temporada 9 */}
          <Route path="temporadas/9" element={<SeasonLayout />}>
            <Route index element={<SeasonStandings />} />

            <Route path="equipos" element={<Teams />} />

            <Route path="clasificaciones" element={<Classifications />} />

            <Route path="pilotos" element={<Drivers />} />

            <Route path="calendario" element={<Calendar />} />

            <Route path="calendario" element={<Calendar />} />

            <Route
              path="reglamento"
              element={
                <PlaceholderPage
                  title="Reglamento."
                  description="Normativa deportiva de la temporada."
                />
              }
            />

            <Route
              path="estadisticas"
              element={
                <PlaceholderPage
                  title="Estadísticas."
                  description="Estadísticas de la competición."
                />
              }
            />
          </Route>

          <Route
            path="*"
            element={
              <PlaceholderPage
                title="Página no encontrada."
                description="La dirección no existe."
              />
            }
          />

        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
