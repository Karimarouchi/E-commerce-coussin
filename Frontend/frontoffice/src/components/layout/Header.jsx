import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BACKOFFICE_URL } from '../../config'
import { useState, useRef, useEffect } from 'react'
import { MALOO, useFoAppearance } from '../../context/AppearanceContext'
import { useCart } from '../../context/CartContext'
import { useHomeContent } from '../../context/HomeContentContext'
import { useWishlist } from '../../context/WishlistContext'

/* Header TERO : logo à gauche, quelques liens texte à droite.
   Sur l'accueil il flotte, transparent, au-dessus de l'image du hero. */

const linkClass = ({ isActive } = {}) =>
  `font-body text-[16px] tracking-[0.02em] transition-opacity hover:opacity-60 ${
    isActive ? 'text-on-surface' : 'text-on-surface/85'
  }`

const iconClass = 'relative inline-flex items-center justify-center w-10 h-10 text-on-surface transition-opacity hover:opacity-60'

function Icon({ name }) {
  return (
    <span
      className="material-symbols-outlined"
      aria-hidden="true"
      style={{ fontSize: 26, fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24" }}
    >
      {name}
    </span>
  )
}

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'
const PROMO_DISMISS_KEY = 'maloo_promo_dismissed'

const stripSlug = (value) => String(value || '').trim().replace(/^\/+/, '')
const isVisible = (c) => c && String(c.nom || '').trim() && stripSlug(c.slug) && c.visMenu !== false && (!c.statut || c.statut === 'actif')

let menuRequest = null
/**
 * Catégories du menu (cochées « Menu » dans Catégories) et leurs sous-catégories,
 * dans l'ordre « position menu ». Chargées une seule fois.
 */
function useMenuCategories() {
  const [cats, setCats] = useState([])
  useEffect(() => {
    let alive = true
    if (!menuRequest) {
      menuRequest = fetch(`${API}/public/categories/menu`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => [])
    }
    menuRequest.then((raw) => {
      if (!alive) return
      const list = (Array.isArray(raw) ? raw : raw?.data || [])
        .filter((c) => isVisible(c) && c.parentId == null)
        .sort((a, b) => (a.menuPosition ?? 99) - (b.menuPosition ?? 99) || (a.displayOrder ?? 99) - (b.displayOrder ?? 99))
        .map((c) => {
          const slug = stripSlug(c.slug)
          return {
            id: c.id,
            nom: c.nom,
            imageUrl: c.imageUrl || null,
            href: `/produits/${slug}`,
            children: (c.children || [])
              .filter(isVisible)
              .sort((a, b) => (a.menuPosition ?? 99) - (b.menuPosition ?? 99) || (a.displayOrder ?? 99) - (b.displayOrder ?? 99))
              .map((ch) => ({ id: ch.id, nom: ch.nom, href: `/produits/${slug}/${stripSlug(ch.slug)}` })),
          }
        })
      setCats(list)
    })
    return () => {
      alive = false
    }
  }, [])
  return cats
}

let collectionsRequest = null
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()

/**
 * Collections cochées « Menu principal » dans Collections (actives), dans l'ordre renvoyé
 * par l'API. Chacune se range sous sa catégorie parente ; « En vedette dans le menu »
 * la fait passer dans les images du panneau.
 */
function useMenuCollections() {
  const [collections, setCollections] = useState([])
  useEffect(() => {
    let alive = true
    if (!collectionsRequest) {
      collectionsRequest = fetch(`${API}/public/collections/menu`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => [])
    }
    collectionsRequest.then((raw) => {
      if (!alive) return
      const list = (Array.isArray(raw) ? raw : raw?.data || [])
        .filter((c) => c && String(c.nom || '').trim() && stripSlug(c.slug) && c.visMenu !== false && (!c.statut || c.statut === 'active'))
        .map((c) => ({
          id: c.id,
          nom: c.nom,
          href: `/collection/${stripSlug(c.slug)}`,
          imageUrl: c.imageUrl || c.bannerUrl || null,
          parent: c.menuParentCategory || '',
          featured: Boolean(c.menuFeatured),
        }))
      setCollections(list)
    })
    return () => {
      alive = false
    }
  }, [])
  return collections
}

/** Range les collections sous leur catégorie ; celles sans catégorie du menu vont dans « Collections ». */
function withCollections(categories, collections) {
  const cats = categories.map((cat) => ({
    ...cat,
    collections: collections.filter((col) => sameName(col.parent, cat.nom)),
  }))
  const orphans = collections.filter((col) => !categories.some((cat) => sameName(col.parent, cat.nom)))
  return { cats, orphans }
}

/** Images du panneau : jusqu'à 2 collections « en vedette », sinon la première catégorie illustrée. */
function menuFeatures(categories, collections) {
  const featured = collections.filter((c) => c.featured && c.imageUrl).slice(0, 2)
  if (featured.length) return featured
  const cat = categories.find((c) => c.imageUrl)
  return cat ? [cat] : []
}

function CollectionLinks({ collections, onClose, className = 'text-[15px]' }) {
  if (!collections.length) return null
  return (
    <ul className="mt-4 space-y-3">
      {collections.map((col) => (
        <li key={`col-${col.id}`}>
          <Link to={col.href} onClick={onClose} className={`${className} italic text-on-surface-variant hover:text-on-surface transition-colors`}>
            {col.nom}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/**
 * Panneau « Boutique » : une colonne par catégorie (sous-catégories puis collections dessous),
 * une colonne « Collections » pour celles sans catégorie, et les images à droite.
 */
function ShopMenu({ categories, collections, onEnter, onClose }) {
  const { cats, orphans } = withCollections(categories, collections)
  const features = menuFeatures(categories, collections)
  return (
    <div
      className="absolute inset-x-0 top-full bg-surface border-y border-outline-variant/60 shadow-[0_30px_60px_-40px_rgba(20,20,20,0.35)] maloo-menu-in"
      onMouseEnter={onEnter}
    >
      <div className="max-w-[1440px] mx-auto px-6 lg:px-20 py-10 lg:py-12 grid grid-cols-12 gap-10">
        <div
          className={`${
            features.length === 2 ? 'col-span-6 grid-cols-2' : features.length ? 'col-span-8 grid-cols-3' : 'col-span-12 grid-cols-4'
          } grid gap-x-10 gap-y-10 content-start`}
        >
          <div>
            <Link to="/produits" onClick={onClose} className="font-headline text-[15px] tracking-[0.02em] text-on-surface hover:opacity-60 transition-opacity">
              Toute la boutique
            </Link>
          </div>
          {cats.map((cat) => (
            <div key={cat.id}>
              <Link to={cat.href} onClick={onClose} className="font-headline text-[15px] tracking-[0.02em] text-on-surface hover:opacity-60 transition-opacity">
                {cat.nom}
              </Link>
              {cat.children.length > 0 && (
                <ul className="mt-4 space-y-3">
                  {cat.children.map((ch) => (
                    <li key={ch.id}>
                      <Link to={ch.href} onClick={onClose} className="text-[15px] text-on-surface-variant hover:text-on-surface transition-colors">
                        {ch.nom}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <CollectionLinks collections={cat.collections} onClose={onClose} />
            </div>
          ))}
          {orphans.length > 0 && (
            <div>
              <span className="font-headline text-[15px] tracking-[0.02em] text-on-surface">Collections</span>
              <CollectionLinks collections={orphans} onClose={onClose} />
            </div>
          )}
        </div>
        {features.length > 0 && (
          <div className={`${features.length === 2 ? 'col-span-6 grid-cols-2' : 'col-span-4 grid-cols-1'} grid gap-6`}>
            {features.map((feature) => (
              <Link key={feature.href} to={feature.href} onClick={onClose} className="group block">
                <div className={`relative ${features.length === 2 ? 'aspect-[4/5]' : 'aspect-[4/3]'} overflow-hidden bg-[#ECE6DC]`}>
                  <img src={feature.imageUrl} alt={feature.nom} className="absolute inset-0 w-full h-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]" />
                </div>
                <span className="mt-4 maloo-link">
                  {feature.nom}
                  <span className="material-symbols-outlined">arrow_forward</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Barre d'annonce (code promo, livraison offerte…) — texte « Barre promo » de Contenu Accueil.
 * Masquée si le texte est vide ; le visiteur peut la fermer pour la session
 * (elle revient si le texte change).
 */
function PromoBar() {
  const { content } = useHomeContent()
  const message = String(content?.promoBarText || '').trim()
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(PROMO_DISMISS_KEY))
  if (!message || dismissed === message) return null
  return (
    <div className="relative bg-primary text-[#F7F3EC]">
      <p className="max-w-[1440px] mx-auto px-12 py-2.5 text-center font-label text-[10px] sm:text-[11px] uppercase tracking-[0.24em] leading-relaxed">
        {message}
      </p>
      <button
        type="button"
        onClick={() => {
          sessionStorage.setItem(PROMO_DISMISS_KEY, message)
          setDismissed(message)
        }}
        className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 p-1 opacity-70 hover:opacity-100 transition-opacity"
        aria-label="Fermer l’annonce"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 16 }}>close</span>
      </button>
    </div>
  )
}

/** Icône + pastille du nombre d'articles (sac du panier, cœur des favoris). */
function CartIcon({ count, name = 'shopping_bag' }) {
  return (
    <>
      <Icon name={name} />
      {count > 0 && (
        <span
          className="absolute top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-btn text-[10px] leading-[18px] text-center font-body"
          style={{ color: 'rgb(var(--fo-btn-text))' }}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </>
  )
}

export default function Header() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { itemCount } = useCart()
  const { count: favoriteCount } = useWishlist()
  const favoritesLabel = `Favoris${favoriteCount ? ` (${favoriteCount})` : ''}`
  const { brandName, logoNavbar, logoMain, logoScale } = useFoAppearance()

  const [showMenu, setShowMenu] = useState(false)
  const [showNav, setShowNav] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const [mobileShopOpen, setMobileShopOpen] = useState(false)
  const menuRef = useRef(null)
  const closeTimer = useRef(null)
  const menuCategories = useMenuCategories()
  const menuCollections = useMenuCollections()
  const hasShopMenu = menuCategories.length > 0 || menuCollections.length > 0
  const mobileShop = withCollections(menuCategories, menuCollections)

  const openShop = () => {
    clearTimeout(closeTimer.current)
    if (hasShopMenu) setShopOpen(true)
  }
  const closeShopSoon = () => {
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setShopOpen(false), 140)
  }
  const closeShop = () => {
    clearTimeout(closeTimer.current)
    setShopOpen(false)
  }

  useEffect(() => {
    if (!shopOpen) return
    const onKey = (e) => e.key === 'Escape' && closeShop()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [shopOpen])
  const user = JSON.parse(localStorage.getItem('user') || 'null')
  const overlay = pathname === '/'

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

  useEffect(() => {
    setShowNav(false)
    setShowMenu(false)
    setShopOpen(false)
    setMobileShopOpen(false)
  }, [pathname])

  const handleLogout = () => {
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
    setShowMenu(false)
    navigate('/login')
  }

  const openBackoffice = (e) => {
    e.preventDefault()
    setShowMenu(false)
    const t = localStorage.getItem('accessToken')
    const r = localStorage.getItem('refreshToken')
    const u = localStorage.getItem('user')
    window.location.href =
      t && r
        ? `${BACKOFFICE_URL}/auth-callback#accessToken=${encodeURIComponent(t)}&refreshToken=${encodeURIComponent(r)}&user=${encodeURIComponent(u || '')}`
        : BACKOFFICE_URL
  }

  const brand = brandName || MALOO.brandName
  const logo = logoNavbar || logoMain || MALOO.wordmarkDark
  const scale = Math.min(2, Math.max(0.5, Number(logoScale) > 0 ? Number(logoScale) / 100 : 1))
  const logoHeight = Math.round(32 * scale)
  const cartLabel = `Panier${itemCount > 0 ? ` (${itemCount > 99 ? '99+' : itemCount})` : ''}`

  return (
    <>
      {/* Accueil : l'annonce et l'en-tête flottent ensemble au-dessus du hero. */}
      <div className={overlay ? 'absolute top-0 inset-x-0 z-50' : 'contents'}>
      <PromoBar />
      <header
        className={`${
          overlay
            ? `relative transition-colors duration-300 ${shopOpen ? 'bg-surface' : 'bg-transparent'}`
            : 'sticky top-0 bg-surface/95 backdrop-blur-md border-b border-outline-variant/60'
        } inset-x-0 z-50`}
        onMouseLeave={closeShopSoon}
      >
        <div className="h-[84px] lg:h-[104px] max-w-[1440px] mx-auto px-6 lg:px-20 flex items-center justify-between gap-8">
          <Link to="/" className="flex items-center shrink-0" aria-label={`${brand} — accueil`}>
            <img alt={brand} className="w-auto object-contain max-w-[170px]" style={{ height: `${logoHeight}px` }} src={logo} />
          </Link>

          <nav className="hidden md:flex items-center gap-10 lg:gap-14">
            <div onMouseEnter={openShop} onFocus={openShop} className="flex items-center">
              <NavLink
                to="/produits"
                className={linkClass}
                aria-haspopup={hasShopMenu ? 'true' : undefined}
                aria-expanded={hasShopMenu ? shopOpen : undefined}
              >
                Boutique
              </NavLink>
            </div>
            <Link to="/#atelier" className={linkClass()} onMouseEnter={closeShopSoon}>
              Atelier
            </Link>
            <div className="flex items-center gap-2 -mr-2" onMouseEnter={closeShopSoon}>
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                className={iconClass}
                onClick={() => (user ? setShowMenu((v) => !v) : navigate('/login'))}
                aria-label={user ? 'Mon compte' : 'Connexion'}
                title={user ? 'Mon compte' : 'Connexion'}
              >
                <Icon name="person" />
              </button>
              {showMenu && user && (
                <div className="absolute right-0 top-full mt-6 w-64 z-[60] bg-surface border border-outline-variant/70 shadow-[0_18px_40px_-20px_rgba(20,20,20,0.25)]">
                  <div className="px-6 pt-6 pb-4">
                    <p className="maloo-eyebrow mb-3">Mon compte</p>
                    <p className="font-headline text-[15px] leading-tight text-on-surface">{user.name}</p>
                    <p className="text-[12px] text-on-surface-variant mt-1">{user.email}</p>
                  </div>
                  <div className="mx-6 border-t border-outline-variant/60" />
                  <div className="py-2">
                    <Link to="/profil" className="block px-6 py-3 text-[14px] text-on-surface-variant hover:text-on-surface">
                      Mon profil
                    </Link>
                    {user.roleName && user.roleName !== 'CLIENT' && (
                      <a href="#" onClick={openBackoffice} className="block px-6 py-3 text-[14px] text-on-surface-variant hover:text-on-surface">
                        Backoffice
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-6 py-3 text-[14px] text-on-surface-variant hover:text-error"
                    >
                      Déconnexion
                    </button>
                  </div>
                </div>
              )}
            </div>
            <Link to="/favoris" className={iconClass} aria-label={favoritesLabel} title={favoritesLabel}>
              <CartIcon name="favorite" count={favoriteCount} />
            </Link>
            <Link to="/panier" className={iconClass} aria-label={cartLabel} title={cartLabel}>
              <CartIcon count={itemCount} />
            </Link>
            </div>
          </nav>

          <div className="flex md:hidden items-center gap-1">
            <Link to={user ? '/profil' : '/login'} className={iconClass} aria-label={user ? 'Mon compte' : 'Connexion'}>
              <Icon name="person" />
            </Link>
            <Link to="/favoris" className={iconClass} aria-label={favoritesLabel}>
              <CartIcon name="favorite" count={favoriteCount} />
            </Link>
            <Link to="/panier" className={iconClass} aria-label={cartLabel}>
              <CartIcon count={itemCount} />
            </Link>
            <button
              type="button"
              className="p-1 -mr-1 text-on-surface"
              onClick={() => setShowNav((v) => !v)}
              aria-label={showNav ? 'Fermer le menu' : 'Ouvrir le menu'}
            >
              <span className="material-symbols-outlined text-[24px] font-light">{showNav ? 'close' : 'menu'}</span>
            </button>
          </div>
        </div>
        {shopOpen && hasShopMenu && (
          <div className="hidden md:block">
            <ShopMenu categories={menuCategories} collections={menuCollections} onEnter={openShop} onClose={closeShop} />
          </div>
        )}
      </header>
      </div>

      {showNav && (
        <div className="fixed inset-0 z-40 bg-surface md:hidden pt-32 maloo-rise">
          <nav className="px-6 flex flex-col gap-7 max-h-[calc(100vh-9rem)] overflow-y-auto pb-10">
            <div>
              <div className="flex items-center justify-between gap-4">
                <Link to="/produits" className="maloo-display text-[26px] text-on-surface">
                  Boutique
                </Link>
                {hasShopMenu && (
                  <button
                    type="button"
                    onClick={() => setMobileShopOpen((v) => !v)}
                    className="p-1 text-on-surface"
                    aria-expanded={mobileShopOpen}
                    aria-label="Afficher les catégories"
                  >
                    <span className={`material-symbols-outlined transition-transform ${mobileShopOpen ? 'rotate-180' : ''}`}>expand_more</span>
                  </button>
                )}
              </div>
              {mobileShopOpen && (
                <ul className="mt-5 pl-1 space-y-4 border-l border-outline-variant/70">
                  {mobileShop.cats.map((cat) => (
                    <li key={cat.id} className="pl-4">
                      <Link to={cat.href} className="font-headline text-[16px] text-on-surface">
                        {cat.nom}
                      </Link>
                      {cat.children.length > 0 && (
                        <ul className="mt-3 space-y-2.5">
                          {cat.children.map((ch) => (
                            <li key={ch.id}>
                              <Link to={ch.href} className="text-[15px] text-on-surface-variant">
                                {ch.nom}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                      <CollectionLinks collections={cat.collections} />
                    </li>
                  ))}
                  {mobileShop.orphans.length > 0 && (
                    <li className="pl-4">
                      <span className="font-headline text-[16px] text-on-surface">Collections</span>
                      <CollectionLinks collections={mobileShop.orphans} />
                    </li>
                  )}
                </ul>
              )}
            </div>
            {[
              ['/#atelier', 'Atelier'],
              [user ? '/profil' : '/login', user ? 'Mon compte' : 'Connexion'],
              ['/panier', cartLabel],
            ].map(([to, label]) => (
              <Link key={label} to={to} className="maloo-display text-[26px] text-on-surface">
                {label}
              </Link>
            ))}
            {user && (
              <button type="button" onClick={handleLogout} className="text-left maloo-eyebrow mt-4">
                Déconnexion
              </button>
            )}
          </nav>
        </div>
      )}
    </>
  )
}
