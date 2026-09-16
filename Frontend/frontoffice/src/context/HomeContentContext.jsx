import { createContext, useContext, useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

const HomeContentContext = createContext({ content: null, loaded: false })

export function HomeContentProvider({ children }) {
  const [content, setContent] = useState(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    fetch(`${API}/public/home-content`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setContent(json || null))
      .catch(() => setContent(null))
      .finally(() => setLoaded(true))
  }, [])

  return (
    <HomeContentContext.Provider value={{ content, loaded }}>
      {children}
    </HomeContentContext.Provider>
  )
}

export const useHomeContent = () => useContext(HomeContentContext)
