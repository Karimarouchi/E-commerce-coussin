import { NavLink, useNavigate } from 'react-router-dom'
import { useState, useEffect, useCallback, useRef } from 'react'
import { FRONTOFFICE_URL, loginUrl } from '../../config'
import { notificationApi } from '../../api/notificationApi'

function formatNotifTime(value) {
  if (!value) return ''
  try {
    return new Date(value).toLocaleString('fr-TN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

const navItems = [
  { path: '/dashboard',      label: 'Tableau de bord',  icon: 'dashboard',        moduleKey: 'TABLEAU_DE_BORD' },
  { path: '/produits',       label: 'Produits',          icon: 'inventory_2',      moduleKey: 'PRODUITS' },
  { path: '/commandes',      label: 'Commandes',         icon: 'shopping_cart',    moduleKey: 'COMMANDES' },
  { path: '/retours',        label: 'Retours',           icon: 'assignment_return',moduleKey: 'RETOURS' },
  { path: '/clients',        label: 'Clients',           icon: 'group',            moduleKey: 'CLIENTS' },
  { path: '/collections',    label: 'Collections',       icon: 'category',         moduleKey: 'COLLECTIONS' },
  { path: '/categories',     label: 'Catégories',        icon: 'folder',           moduleKey: 'CATEGORIES' },
  { path: '/bannieres',      label: 'Bannières',         icon: 'view_carousel',    moduleKey: 'BANNIERES' },
  { path: '/tva-livraison',  label: 'TVA & Livraison',   icon: 'local_shipping',   moduleKey: 'TVA_LIVRAISON' },
]

const marketingItems = [
  { path: '/promotions',      label: 'Promotions',      icon: 'campaign', moduleKey: 'PROMOTIONS' },
  { path: '/email-marketing', label: 'Email Marketing', icon: 'mail',     moduleKey: 'EMAIL_MARKETING' },
  { path: '/avis',            label: 'Avis',            icon: 'reviews',  moduleKey: 'AVIS' },
]

const parametresItems = [
  { path: '/apparence', label: 'Apparence',           icon: 'palette',             moduleKey: 'APPARENCE' },
  { path: '/roles',     label: 'Rôles & Permissions', icon: 'admin_panel_settings', moduleKey: 'ROLES_PERMISSIONS' },
  { path: '/compte',    label: 'Compte & Hébergement',icon: 'settings',            moduleKey: 'COMPTE_HEBERGEMENT' },
]

function canSee(permissions, roleName, moduleKey) {
  if (roleName === 'SUPER_ADMIN') return true
  if (!permissions) return false
  return permissions[moduleKey] === true
}

function Sidebar() {
  const navigate = useNavigate()

  const storedUser = JSON.parse(localStorage.getItem('user') || '{}')
  const userPermissions = storedUser.permissions || {}
  const userRole = storedUser.roleName || ''
  const userName = [storedUser.firstName, storedUser.lastName].filter(Boolean).join(' ').trim()
  const userRoleLabel = storedUser.roleLabel || userRole.replace(/_/g, ' ')

  /* ── Notifications (déplacées de la barre supérieure) ── */
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const notifRef = useRef(null)

  const refreshNotifications = useCallback(async () => {
    try {
      const [list, count] = await Promise.all([
        notificationApi.getRecent(),
        notificationApi.unreadCount(),
      ])
      setNotifications(Array.isArray(list) ? list : [])
      setUnreadCount(Number(count) || 0)
    } catch {
      /* ignore if non-admin session */
    }
  }, [])

  useEffect(() => {
    refreshNotifications()
    const timer = setInterval(refreshNotifications, 20000)
    return () => clearInterval(timer)
  }, [refreshNotifications])

  useEffect(() => {
    if (!notifOpen) return undefined
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [notifOpen])

  const handleToggleNotif = async () => {
    const next = !notifOpen
    setNotifOpen(next)
    if (next) await refreshNotifications()
  }

  const handleClickNotif = async (n) => {
    try {
      if (!n.read) await notificationApi.markRead(n.id)
    } catch { /* ignore */ }
    setNotifOpen(false)
    if (n.link) navigate(n.link)
    else if (n.orderId) navigate(`/commandes/${n.orderId}`)
    else navigate('/commandes')
    refreshNotifications()
  }

  const handleMarkAll = async () => {
    try {
      await notificationApi.markAllRead()
      await refreshNotifications()
    } catch { /* ignore */ }
  }

  /* ── read sidebar layout toggles from CSS custom properties ── */
  const readToggle = useCallback((prop) => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(prop).trim()
    return v !== '0'           // '0' → hidden, anything else (including '') → visible
  }, [])

  const [showIcons, setShowIcons] = useState(() => readToggle('--sidebar-show-icons'))
  const [showLogo, setShowLogo]   = useState(() => readToggle('--sidebar-show-logo'))
  const [logoMain, setLogoMain]   = useState(() => document.documentElement.getAttribute('data-logo-main') || '')
  const [logoLight, setLogoLight] = useState(() => document.documentElement.getAttribute('data-logo-light') || '')
  const [isDark, setIsDark]       = useState(() => document.documentElement.classList.contains('dark-mode'))
  const [logoScale, setLogoScale] = useState(() => {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--logo-scale').trim()
    return v ? parseInt(v, 10) : 100
  })
  const [logoAlign, setLogoAlign] = useState(() => {
    return getComputedStyle(document.documentElement).getPropertyValue('--logo-align').trim() || 'left'
  })

  // Pick the right logo: use light variant in dark mode if available, else main
  const logoSrc = (isDark && logoLight) ? logoLight : logoMain

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setShowIcons(readToggle('--sidebar-show-icons'))
      setShowLogo(readToggle('--sidebar-show-logo'))
      setLogoMain(document.documentElement.getAttribute('data-logo-main') || '')
      setLogoLight(document.documentElement.getAttribute('data-logo-light') || '')
      setIsDark(document.documentElement.classList.contains('dark-mode'))
      const v = getComputedStyle(document.documentElement).getPropertyValue('--logo-scale').trim()
      setLogoScale(v ? parseInt(v, 10) : 100)
      setLogoAlign(getComputedStyle(document.documentElement).getPropertyValue('--logo-align').trim() || 'left')
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-logo-main', 'data-logo-light'] })
    return () => observer.disconnect()
  }, [readToggle])

  const handleLogout = () => {
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
    window.location.href = loginUrl()
  }

  return (
    <aside className="w-64 bg-white border-r border-slate-200 hidden lg:flex flex-col sticky top-0 h-screen font-sidebar">
      {/* Logo */}
      {showLogo && (
      <div className={`px-[10px] py-[5px] flex items-center ${logoAlign === 'center' ? 'justify-center' : ''}`}>
        <img
          src={logoSrc || (isDark ? '/brand/maloo-wordmark-creme.png' : '/brand/maloo-wordmark-midnight.png')}
          alt="Maloo"
          className="w-auto object-contain transition-all duration-200"
          style={{ height: `${36 * logoScale / 100}px`, maxWidth: '200px' }}
        />
      </div>
      )}

      {/* Navigation */}
      <nav className="mt-4 px-3 pb-3 flex-1 space-y-1 overflow-y-auto">
        {navItems.filter(item => canSee(userPermissions, userRole, item.moduleKey)).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all text-sm ${
                isActive
                  ? 'bg-slate-100 text-sidebar font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-sidebar'
              }`
            }
          >
            {showIcons && <span className="material-symbols-outlined text-[20px]">{item.icon}</span>}
            {item.label}
          </NavLink>
        ))}

        {/* Marketing Section — afficher seulement si au moins 1 item visible */}
        {marketingItems.some(item => canSee(userPermissions, userRole, item.moduleKey)) && (
          <div className="pt-4 pb-2 px-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Marketing
          </div>
        )}
        {marketingItems.filter(item => canSee(userPermissions, userRole, item.moduleKey)).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all text-sm ${
                isActive
                  ? 'bg-slate-100 text-sidebar font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-sidebar'
              }`
            }
          >
            {showIcons && <span className="material-symbols-outlined text-[20px]">{item.icon}</span>}
            {item.label}
          </NavLink>
        ))}

        {/* Paramètres Section — afficher seulement si au moins 1 item visible */}
        {parametresItems.some(item => canSee(userPermissions, userRole, item.moduleKey)) && (
          <div className="pt-4 pb-2 px-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Paramètres
          </div>
        )}
        {parametresItems.filter(item => canSee(userPermissions, userRole, item.moduleKey)).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all text-sm ${
                isActive
                  ? 'bg-slate-100 text-sidebar font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-sidebar'
              }`
            }
          >
            {showIcons && <span className="material-symbols-outlined text-[20px]">{item.icon}</span>}
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Utilisateur connecté + Notifications + Voir site + Logout
          — bloc fixe, visuellement détaché de la navigation défilante */}
      <div className="p-3 mt-auto border-t-2 border-slate-200 bg-slate-50 space-y-1">
        {(userName || userRoleLabel) && (
          <div className="mb-2 min-w-0 rounded-xl border border-brand/20 bg-brand/5 px-3 py-2.5">
            {userName && (
              <p className="text-sm font-bold text-sidebar truncate" title={userName}>{userName}</p>
            )}
            {userRoleLabel && (
              <span
                className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full border border-brand/20 bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand"
                title={userRoleLabel}
              >
                <span className="material-symbols-outlined text-[12px] leading-none">badge</span>
                <span className="truncate">{userRoleLabel}</span>
              </span>
            )}
          </div>
        )}

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={handleToggleNotif}
            aria-expanded={notifOpen}
            className={`w-full flex items-center gap-3 px-4 py-2 rounded-lg transition-all ${
              notifOpen ? 'bg-white text-sidebar shadow-sm' : 'text-slate-600 hover:bg-white hover:text-sidebar'
            }`}
          >
            {showIcons && <span className="material-symbols-outlined text-[20px]">notifications</span>}
            <span className="text-sm font-medium">Notifications</span>
            {unreadCount > 0 && (
              <span className="ml-auto min-w-5 h-5 px-1.5 bg-red-500 text-[11px] text-white flex items-center justify-center rounded-full font-bold">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute bottom-full mb-2 left-0 w-80 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-bold text-slate-800">Notifications</p>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAll}
                    className="text-[11px] font-bold text-brand hover:underline"
                  >
                    Tout marquer lu
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-slate-400">
                    Aucune notification
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleClickNotif(n)}
                      className={`w-full text-left px-4 py-3 border-b border-slate-50 hover:bg-slate-50 transition-colors ${
                        n.read ? 'bg-white' : 'bg-brand/5'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className={`material-symbols-outlined text-[20px] mt-0.5 ${
                          n.read ? 'text-slate-300' : 'text-brand'
                        }`}>
                          shopping_bag
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-slate-800 truncate">{n.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-[10px] text-slate-400 mt-1">{formatNotifTime(n.createdAt)}</p>
                        </div>
                        {!n.read && (
                          <span className="mt-1 w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
              <button
                type="button"
                onClick={() => { setNotifOpen(false); navigate('/commandes') }}
                className="w-full text-center text-xs font-bold text-brand py-3 hover:bg-slate-50 border-t border-slate-100"
              >
                Voir toutes les commandes
              </button>
            </div>
          )}
        </div>

        <a
          href={FRONTOFFICE_URL}
          className="w-full flex items-center gap-3 px-4 py-2 text-slate-600 hover:bg-white hover:text-sidebar rounded-lg transition-all"
        >
          {showIcons && <span className="material-symbols-outlined text-[20px]">language</span>}
          <span className="text-sm font-medium">Voir le site</span>
        </a>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-4 py-2 text-red-600 hover:bg-red-100 rounded-lg transition-all"
        >
          {showIcons && <span className="material-symbols-outlined text-[20px]">logout</span>}
          <span className="text-sm font-medium">Déconnexion</span>
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
