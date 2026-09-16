import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'

function Layout() {
  return (
    <div className="h-screen flex bg-slate-50">
      {/* Sidebar */}
      <Sidebar />

      {/* Contenu principal — pas de barre supérieure : titre et actions
          sont rendus par PageHeader dans chaque page. */}
      <div className="flex flex-col flex-1 min-w-0 h-screen overflow-y-auto" id="main-scroll">
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default Layout
