import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { scheduleAutoLogout } from '../api/apiClient'
import { loginUrl } from '../config'

/**
 * Les jetons arrivent dans le fragment (#…) : contrairement à la query string, il n'est
 * jamais envoyé au serveur ni recopié dans les logs / l'en-tête Referer. On l'efface aussitôt.
 */
export default function AuthCallback() {
  const navigate = useNavigate()
  // StrictMode exécute l'effet deux fois en dev : au 2e passage le fragment a déjà été effacé,
  // il ne faut donc pas renvoyer vers la page de connexion.
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) return
    handled.current = true

    const raw = window.location.hash ? window.location.hash.slice(1) : window.location.search.slice(1)
    const params = new URLSearchParams(raw)
    const accessToken = params.get('accessToken')
    const refreshToken = params.get('refreshToken')
    const user = params.get('user')
    window.history.replaceState(null, '', window.location.pathname)

    if (accessToken && refreshToken) {
      localStorage.setItem('accessToken', accessToken)
      localStorage.setItem('refreshToken', refreshToken)
      if (user) localStorage.setItem('user', user)
      scheduleAutoLogout()
      navigate('/dashboard', { replace: true })
    } else if (localStorage.getItem('accessToken')) {
      // Jetons déjà enregistrés (rechargement de /auth-callback, double exécution…)
      navigate('/dashboard', { replace: true })
    } else {
      window.location.href = loginUrl('backoffice')
    }
  }, [navigate])

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-slate-500">Authentification en cours...</p>
    </div>
  )
}
