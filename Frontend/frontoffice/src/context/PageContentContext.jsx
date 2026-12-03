import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { mergePage } from '../content/pageDefaults'

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

const PageContentContext = createContext({ pages: {}, loaded: false })

/** Charge une fois le contenu des pages personnalisées (Apparence → Pages). */
export function PageContentProvider({ children }) {
  const [pages, setPages] = useState({})
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    fetch(`${API}/public/pages`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((json) => setPages(json && typeof json === 'object' ? json : {}))
      .catch(() => setPages({}))
      .finally(() => setLoaded(true))
  }, [])

  const value = useMemo(() => ({ pages, loaded }), [pages, loaded])
  return <PageContentContext.Provider value={value}>{children}</PageContentContext.Provider>
}

/** Contenu d'une page : valeurs par défaut complétées par celles du back-office. */
export function usePageContent(key) {
  const { pages, loaded } = useContext(PageContentContext)
  const page = useMemo(() => mergePage(key, pages?.[key]), [key, pages])
  return { page, loaded }
}
