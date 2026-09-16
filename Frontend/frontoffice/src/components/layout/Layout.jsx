import { Outlet } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import { HomeContentProvider } from '../../context/HomeContentContext'

export default function Layout() {
  return (
    <HomeContentProvider>
      <div className="min-h-screen flex flex-col bg-background text-on-background">
        <Header />
        <main className="flex-1 flex flex-col">
          <Outlet />
        </main>
        <Footer />
      </div>
    </HomeContentProvider>
  )
}
