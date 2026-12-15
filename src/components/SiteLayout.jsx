
import { Outlet } from 'react-router-dom'
import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'

function SiteLayout() {
  return (
    <div className="oru-site">
      <SiteHeader />

      <Outlet />

      <SiteFooter />
    </div>
  )
}

export default SiteLayout
