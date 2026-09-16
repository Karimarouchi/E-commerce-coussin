import { Link, useNavigate } from 'react-router-dom'
import { BACKOFFICE_URL } from '../../config'
import { useState, useRef, useEffect } from 'react'
import axios from 'axios'
import { useFoAppearance } from '../../context/AppearanceContext'
import { useHomeContent } from '../../context/HomeContentContext'
import { useCart } from '../../context/CartContext'

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

function stripSlug(slug) {
  return String(slug || '').replace(/^\//, '')
}

/** Sous-catégories visibles dans le menu, renvoyées par /public/categories/menu. */
function subCategories(cat) {
  return (cat?.children || []).filter((c) => c && String(c.nom || '').trim() && String(c.slug || '').trim())
}

export default function Header() {
  const navigate = useNavigate()
  const { itemCount } = useCart()
  const { brandName, logoNavbar, logoMain, logoScale, logoAlign } = useFoAppearance()
  const { content } = useHomeContent()

  const [showMenu, setShowMenu] = useState(false)
  const [showNav, setShowNav] = useState(false)
  const menuRef = useRef(null)
  const user = JSON.parse(localStorage.getItem('user') || 'null')
  const [categories, setCategories] = useState([])

  useEffect(() => {
    axios
      .get(`${API}/public/categories/menu`)
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : []
        setCategories(list)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowMenu(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => {
    document.body.style.overflow = showNav ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [showNav])

  const handleLogout = () => {
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
    setShowMenu(false)
    navigate('/login')
  }

  const brand = brandName || ''
  const logo = logoNavbar || logoMain
  const scale = Math.min(2, Math.max(0.5, Number(logoScale) > 0 ? Number(logoScale) / 100 : 1))
  const logoHeight = Math.round(32 * scale)
  const promo = String(content?.promoBarText || '').trim()

  const goTo = (path) => {
    setShowNav(false)
    navigate(path)
  }

  return (
    <>
      <header className="sticky top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-md shadow-[0_1px_8px_rgba(43,33,30,0.04)]">
        {promo && (
          <div className="bg-primary-container text-on-primary py-space-xs px-gutter text-center">
            <p className="font-label-sm text-label-sm uppercase tracking-widest text-primary-fixed">
              {promo}
            </p>
          </div>
        )}
        <div className="h-20 max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin flex items-center justify-between gap-space-md">
          <Link
            to="/"
            className={`flex items-center gap-space-sm min-w-0 ${logoAlign === 'center' ? 'flex-1 justify-center xl:flex-none xl:justify-start' : ''}`}
          >
            {logo ? (
              <img
                alt={brand || 'Logo'}
                className="w-auto object-contain max-w-[220px]"
                style={{ height: `${logoHeight}px` }}
                src={logo}
              />
            ) : (
              brand && (
                <span className="font-headline-sm text-headline-sm text-primary truncate">{brand}</span>
              )
            )}
          </Link>

          <nav className="hidden xl:flex items-center gap-space-lg">
            {categories.map((cat) => {
              const children = subCategories(cat)
              return (
                <div key={cat.id || cat.slug} className="relative group">
                  <Link
                    to={`/produits/${stripSlug(cat.slug)}`}
                    className="flex items-center gap-1 font-label-md text-label-md uppercase tracking-wider text-on-surface-variant hover:text-on-surface py-space-xs px-space-sm transition-colors"
                  >
                    {cat.nom}
                    {children.length > 0 && (
                      <span className="material-symbols-outlined text-[16px] transition-transform duration-200 group-hover:rotate-180">
                        expand_more
                      </span>
                    )}
                  </Link>

                  {children.length > 0 && (
                    <div className="absolute left-0 top-full pt-space-xs z-[60] opacity-0 invisible translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 transition-all duration-200">
                      <div className="min-w-[220px] py-space-sm bg-surface-container-lowest/95 backdrop-blur-xl border border-outline-variant/40 rounded-xl shadow-lg overflow-hidden">
                        {children.map((child) => (
                          <Link
                            key={child.id || child.slug}
                            to={`/produits/${stripSlug(child.slug)}`}
                            className="block px-space-md py-space-xs font-label-md text-label-md text-on-surface-variant hover:bg-surface-container hover:text-primary transition-colors"
                          >
                            {child.nom}
                          </Link>
                        ))}
                        <div className="mx-space-md my-space-xs border-t border-outline-variant/30" />
                        <Link
                          to={`/produits/${stripSlug(cat.slug)}`}
                          className="flex items-center gap-space-xs px-space-md py-space-xs font-label-sm text-label-sm uppercase tracking-wider text-primary hover:text-primary-container transition-colors"
                        >
                          Voir tout {cat.nom}
                          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </nav>

          <div className="flex items-center gap-space-md">
            <button
              aria-label="Rechercher"
              className="p-space-xs text-on-surface-variant hover:text-on-surface transition-colors"
              type="button"
              onClick={() => navigate('/produits')}
            >
              <span className="material-symbols-outlined text-[22px]">search</span>
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                className="flex items-center p-space-xs text-on-surface-variant hover:text-on-surface"
                onClick={() => {
                  if (!user) {
                    navigate('/login')
                    return
                  }
                  setShowMenu((v) => !v)
                }}
                aria-label="Compte"
              >
                <span className="material-symbols-outlined text-[22px]">person</span>
              </button>
              {showMenu && user && (
                <div className="absolute right-0 top-full mt-4 w-64 z-[60] bg-surface-container-lowest/95 backdrop-blur-xl border border-outline-variant/40 rounded-xl shadow-lg overflow-hidden">
                  <div className="px-5 pt-5 pb-4">
                    <p className="font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant mb-1">
                      Mon compte
                    </p>
                    <p className="font-headline-sm text-on-surface leading-none">{user.name}</p>
                    <p className="text-[10px] text-on-surface-variant mt-1">{user.email}</p>
                  </div>
                  <div className="mx-5 border-t border-outline-variant/30" />
                  <div className="py-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(false)
                        navigate('/profil')
                      }}
                      className="w-full text-left px-5 py-3 font-label-md text-label-md text-on-surface-variant hover:text-primary"
                    >
                      Mon profil
                    </button>
                    {user.roleName && user.roleName !== 'CLIENT' && (
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault()
                          setShowMenu(false)
                          const t = localStorage.getItem('accessToken')
                          const r = localStorage.getItem('refreshToken')
                          const u = localStorage.getItem('user')
                          if (t && r) {
                            window.location.href = `${BACKOFFICE_URL}/auth-callback?accessToken=${encodeURIComponent(t)}&refreshToken=${encodeURIComponent(r)}&user=${encodeURIComponent(u || '')}`
                          } else {
                            window.location.href = BACKOFFICE_URL
                          }
                        }}
                        className="block w-full text-left px-5 py-3 font-label-md text-label-md text-on-surface-variant hover:text-primary"
                      >
                        Backoffice
                      </a>
                    )}
                  </div>
                  <div className="mx-5 border-t border-outline-variant/30" />
                  <div className="py-2">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-5 py-3 font-label-md text-label-md text-on-surface-variant hover:text-error"
                    >
                      Déconnexion
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              className="relative flex items-center gap-space-xs py-space-xs px-space-sm rounded bg-surface-container hover:bg-surface-container-high transition-colors text-on-surface"
              onClick={() => navigate('/panier')}
              aria-label="Panier"
            >
              <span className="material-symbols-outlined text-[20px]">shopping_bag</span>
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex items-center justify-center h-4 w-4 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-[9px] font-bold">
                  {itemCount > 9 ? '9+' : itemCount}
                </span>
              )}
            </button>

            <button
              type="button"
              className="xl:hidden p-space-xs text-on-surface-variant hover:text-on-surface"
              onClick={() => setShowNav((v) => !v)}
              aria-label={showNav ? 'Fermer le menu' : 'Ouvrir le menu'}
            >
              <span className="material-symbols-outlined text-[28px]">{showNav ? 'close' : 'menu'}</span>
            </button>
          </div>
        </div>
      </header>

      {showNav && (
        <div className="fixed inset-0 z-40 bg-background xl:hidden pt-28">
          <nav className="max-w-[1440px] mx-auto px-gutter-mobile py-space-lg flex flex-col gap-space-md overflow-y-auto max-h-[calc(100vh-8rem)]">
            {categories.map((cat) => (
              <div key={cat.id || cat.slug}>
                <button
                  type="button"
                  onClick={() => goTo(`/produits/${stripSlug(cat.slug)}`)}
                  className="text-left font-headline-md text-headline-md text-primary"
                >
                  {cat.nom}
                </button>
                {subCategories(cat).length > 0 && (
                  <div className="mt-space-sm pl-space-md border-l border-outline-variant/40 flex flex-col gap-space-sm">
                    {subCategories(cat).map((child) => (
                      <button
                        key={child.id || child.slug}
                        type="button"
                        onClick={() => goTo(`/produits/${stripSlug(child.slug)}`)}
                        className="text-left font-label-md text-label-md text-on-surface-variant"
                      >
                        {child.nom}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => goTo('/produits')}
              className="text-left font-label-lg text-label-lg uppercase tracking-wider text-on-surface-variant"
            >
              Tous les produits
            </button>
          </nav>
        </div>
      )}
    </>
  )
}
