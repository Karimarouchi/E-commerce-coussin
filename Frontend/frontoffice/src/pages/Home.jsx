import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import LoadingScreen from '../components/LoadingScreen'
import ProductTile from '../components/product/ProductTile'
import { useFoAppearance } from '../context/AppearanceContext'
import { useHomeContent } from '../context/HomeContentContext'
import { usePageContent } from '../context/PageContentContext'

/*
 * Accueil Maloo — composition calquée sur la maquette de référence (TERO) :
 *   1. Hero plein cadre : texte à gauche sur la lumière de la photo, mots empilés à droite.
 *      Toutes les bannières Accueil actives défilent par ordre de priorité, chacune avec
 *      sa durée et sa transition (fade, slide, zoom, ken-burns, blur).
 *   1b. Collections : celles cochées « Page d'accueil », à leur place dans la grille bento
 *   2. Pièces choisies : les coussins choisis (jusqu'à 12), 3 ou 4 par ligne
 *   2b. Univers (optionnel) : les catégories choisies dans Contenu Accueil
 *   3. Offre : la bannière « Section Promo » active (code promo, livraison offerte…)
 *   4. Atelier : image pleine hauteur à gauche, texte à droite
 * Tous les textes viennent de « Contenu Accueil » et des bannières du back-office.
 */

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

function pickImage(item) {
  return item?.imageUrl || item?.bannerUrl || item?.mobileImageUrl || null
}

function hasText(value) {
  return Boolean(String(value || '').trim())
}

function resolveLink(href, fallback = '') {
  if (!href) return fallback
  const value = String(href).trim()
  if (!value) return fallback
  if (value.startsWith('http') || value.startsWith('/') || value.startsWith('#')) return value
  return `/${value}`
}

/** « Formes douces, jours clairs » → ['Formes', 'douces', 'jours', 'clairs'] */
function words(text) {
  return String(text || '')
    .split(/[\s,·&/]+/)
    .map((w) => w.trim())
    .filter(Boolean)
}

/** Priorité 1 d'abord ; à égalité, ordre puis ancienneté. */
function byPriority(a, b) {
  return (a.priorite ?? 99) - (b.priorite ?? 99) || (a.ordre ?? 99) - (b.ordre ?? 99) || (a.id ?? 0) - (b.id ?? 0)
}

function fetchBanners(position, segment) {
  return fetch(`${API}/public/banners?position=${position}${segment ? `&segment=${segment}` : ''}`)
    .then((r) => (r.ok ? r.json() : { data: [] }))
    .then((json) =>
      (Array.isArray(json?.data) ? json.data : []).filter((b) => pickImage(b) || hasText(b.titre)).sort(byPriority),
    )
    .catch(() => [])
}

/** Durée d'affichage d'une bannière, en secondes (3 s minimum). */
function slideSeconds(banner) {
  return Math.max(3, Number(banner?.dureeSecondes) || 6)
}

/** Classe CSS de la transition choisie dans le back-office (index.css → « Hero banner animations »). */
function transitionClass(banner, dir) {
  switch (banner?.animation) {
    case 'slide':
      return dir < 0 ? 'hero-slide-prev' : 'hero-slide-next'
    case 'zoom':
      return 'hero-zoom'
    case 'ken-burns':
      return 'hero-ken-burns'
    case 'blur':
      return 'hero-blur'
    default:
      return 'hero-fade'
  }
}

const pad = (n) => String(n).padStart(2, '0')

const stripSlug = (value) => String(value || '').trim().replace(/^\/+/, '')

/**
 * Catégories de l'accueil : celles choisies dans Contenu Accueil (dans cet ordre),
 * sinon les catégories principales cochées « Accueil ». Les sous-catégories pointent
 * vers /produits/parent/enfant.
 */
function homeCategories(raw, ids) {
  const list = (Array.isArray(raw) ? raw : raw?.data || []).filter(
    (c) => c && hasText(c.nom) && hasText(c.slug) && (!c.statut || c.statut === 'actif'),
  )
  const byId = new Map(list.map((c) => [String(c.id), c]))
  const chosen = Array.isArray(ids) && ids.length
    ? ids.map((id) => byId.get(String(id))).filter(Boolean)
    : list
        .filter((c) => c.visHomepage && c.parentId == null)
        .sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99))
  return chosen.map((c) => {
    const parent = c.parentId != null ? byId.get(String(c.parentId)) : null
    const slug = stripSlug(c.slug)
    return {
      id: c.id,
      nom: c.nom,
      parentNom: parent?.nom || '',
      imageUrl: c.imageUrl || null,
      href: parent ? `/produits/${stripSlug(parent.slug)}/${slug}` : `/produits/${slug}`,
    }
  })
}

const COLLECTION_SLOTS = ['principale', 'secondaire-haut', 'secondaire-bas']

/**
 * Collections de l'accueil (grille bento du back-office) : chacune à la place choisie
 * (Principale, Haut, Bas) ; celles cochées sans place remplissent les places libres.
 */
function homeCollections(raw) {
  const list = (Array.isArray(raw) ? raw : raw?.data || []).filter(
    (c) => c && hasText(c.nom) && hasText(c.slug) && c.visHomepage !== false && (!c.statut || c.statut === 'active'),
  )
  const slots = {}
  const rest = []
  list.forEach((c) => {
    if (COLLECTION_SLOTS.includes(c.homepagePosition) && !slots[c.homepagePosition]) slots[c.homepagePosition] = c
    else rest.push(c)
  })
  COLLECTION_SLOTS.forEach((slot) => {
    if (!slots[slot] && rest.length) slots[slot] = rest.shift()
  })
  return COLLECTION_SLOTS.map((slot) => slots[slot])
    .filter(Boolean)
    .map((c) => ({
      id: c.id,
      nom: c.nom,
      description: String(c.description || '').trim(),
      imageUrl: c.imageUrl || c.bannerUrl || c.mobileImageUrl || null,
      href: `/collection/${stripSlug(c.slug)}`,
    }))
}

function Arrow() {
  return <span className="material-symbols-outlined">arrow_forward</span>
}

const LIGHT = { color: '#F7F3EC' }

/** Case de la grille bento : photo pleine case, nom (et texte pour la principale) posé dessus. */
function CollectionCard({ collection, large = false, className = '' }) {
  return (
    <Link to={collection.href} className={`group relative block overflow-hidden bg-[#ECE6DC] ${className}`}>
      {collection.imageUrl ? (
        <img
          src={collection.imageUrl}
          alt={collection.nom}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-on-surface-variant/50">
          <span className="material-symbols-outlined" style={{ fontSize: 40 }}>weekend</span>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
      <div className={`absolute inset-x-0 bottom-0 ${large ? 'p-7 lg:p-10' : 'p-6 lg:p-8'}`} style={LIGHT}>
        <span className="block font-label text-[10px] uppercase tracking-[0.34em] opacity-80 mb-3">Collection</span>
        <h3
          className={`font-headline font-light maloo-balance leading-[1.1] ${
            large ? 'text-[28px] sm:text-[34px] lg:text-[42px]' : 'text-[21px] lg:text-[26px]'
          }`}
        >
          {collection.nom}
        </h3>
        {large && collection.description && (
          <p className="mt-4 max-w-[440px] text-[15px] leading-relaxed opacity-90 line-clamp-2">{collection.description}</p>
        )}
        <span className="mt-5 inline-flex items-center gap-2 text-[14px] tracking-[0.02em]">
          Découvrir la collection
          <span className="material-symbols-outlined transition-transform duration-300 group-hover:translate-x-1" style={{ fontSize: 16 }}>
            arrow_forward
          </span>
        </span>
      </div>
    </Link>
  )
}

/**
 * Section Collections : une seule collection → photo et texte côte à côte ;
 * deux ou trois → grille bento (Principale à gauche, Haut / Bas à droite).
 */
function CollectionsSection({ collections }) {
  const [main, ...side] = collections
  return (
    <section className="w-full bg-surface pt-16 lg:pt-24 pb-4 lg:pb-8" id="collections">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-20">
        <div className="mb-7 lg:mb-9">
          <span className="maloo-eyebrow">{collections.length > 1 ? 'Nos collections' : 'La collection'}</span>
        </div>
        {side.length === 0 ? (
          <Link to={main.href} className="group grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            <div className="lg:col-span-7 relative aspect-[4/3] overflow-hidden bg-[#ECE6DC]">
              {main.imageUrl && (
                <img
                  src={main.imageUrl}
                  alt={main.nom}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]"
                />
              )}
            </div>
            <div className="lg:col-span-5">
              <h2 className="maloo-display maloo-balance text-[30px] sm:text-[38px] lg:text-[46px]">{main.nom}</h2>
              {main.description && <p className="maloo-lede max-w-[440px] mt-6">{main.description}</p>}
              <span className="maloo-link mt-9">
                Découvrir la collection
                <Arrow />
              </span>
            </div>
          </Link>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-[22px]">
            <CollectionCard collection={main} large className="aspect-[4/5] lg:aspect-auto lg:col-span-7 lg:min-h-[640px]" />
            <div className="lg:col-span-5 flex flex-col gap-5 lg:gap-[22px]">
              {side.map((col) => (
                <CollectionCard key={col.id} collection={col} className="aspect-[10/7] lg:aspect-auto lg:flex-1 lg:min-h-[300px]" />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export default function Home() {
  const navigate = useNavigate()
  const location = useLocation()
  const { animations } = useFoAppearance()
  const { content, loaded: contentLoaded } = useHomeContent()
  const { page: homePage, loaded: pagesLoaded } = usePageContent('accueil')
  const [allCategories, setAllCategories] = useState([])
  const [collections, setCollections] = useState([])
  const [heroBanners, setHeroBanners] = useState([])
  const [promoBanner, setPromoBanner] = useState(null)
  // idx : bannière affichée · prev : celle qu'elle recouvre pendant la transition · dir : sens (slide)
  const [slide, setSlide] = useState({ idx: 0, prev: null, dir: 1 })
  const [lsGone, setLsGone] = useState(false)
  const [dataReady, setDataReady] = useState(false)

  useEffect(() => {
    let segment = ''
    try {
      const userStr = localStorage.getItem('user')
      if (userStr) segment = JSON.parse(userStr)?.segmentName || ''
    } catch {
      /* ignore */
    }

    const categoriesP = fetch(`${API}/public/categories`)
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
    const collectionsP = fetch(`${API}/public/collections/homepage`)
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
    Promise.all([fetchBanners('HOMEPAGE_HERO', segment), fetchBanners('SECTION_PROMO', segment), categoriesP, collectionsP])
      .then(([heroes, promos, cats, cols]) => {
        setHeroBanners(heroes)
        setPromoBanner(promos[0] || null)
        setAllCategories(cats)
        setCollections(homeCollections(cols))
      })
      .finally(() => setDataReady(true))
  }, [])

  const showSlide = (target, dir) =>
    setSlide((s) => {
      const n = heroBanners.length
      if (!n) return s
      const idx = ((target % n) + n) % n
      return idx === s.idx ? s : { idx, prev: s.idx, dir }
    })

  // La photo est fondue sur sa gauche : une fois la transition finie, on retire la précédente
  // pour qu'elle ne transparaisse pas.
  useEffect(() => {
    if (slide.prev == null) return
    const timer = setTimeout(() => setSlide((s) => (s.prev == null ? s : { ...s, prev: null })), 1300)
    return () => clearTimeout(timer)
  }, [slide.idx, slide.prev])

  // Diaporama : chaque bannière reste affichée le temps choisi dans le back-office.
  useEffect(() => {
    if (heroBanners.length <= 1) return
    const timer = setTimeout(() => showSlide(slide.idx + 1, 1), slideSeconds(heroBanners[slide.idx]) * 1000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide.idx, heroBanners])

  const ready = dataReady && contentLoaded && pagesLoaded

  // Ancres (/#atelier) : elles n'existent qu'une fois la page rendue.
  useEffect(() => {
    if (!ready || !location.hash) return
    const el = document.getElementById(location.hash.slice(1))
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }, [ready, location.hash])

  const goTo = (href) => {
    if (!href) return
    if (href.startsWith('http')) {
      window.location.href = href
      return
    }
    if (href.startsWith('#')) {
      document.querySelector(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    navigate(href)
  }

  const animate = animations !== false
  const heroBanner = heroBanners[slide.idx] || heroBanners[0] || null
  const prevBanner = slide.prev != null ? heroBanners[slide.prev] : null
  const heroImage = pickImage(heroBanner)
  const prevImage = pickImage(prevBanner)
  const heroSeconds = slideSeconds(heroBanner)
  // Sackers Gothic est large : au-delà de ~22 signes, le titre passe un cran en dessous.
  const longTitle = String(heroBanner?.titre || '').trim().length > 22
  const promoImage = pickImage(promoBanner)
  const heroWords = words(content?.heroPillText)
  const featured = (content?.featuredProducts || []).slice(0, 12)
  const fourColumns = Number(homePage.productsColumns) === 4
  const universes = homePage.showCategories ? homeCategories(allCategories, homePage.categoryIds) : []
  const studioWords = words(content?.manifestoCaptionText)
  const showStudio = hasText(content?.manifestoTitle) || hasText(content?.manifestoBody) || hasText(content?.manifestoImageUrl)

  return (
    <>
      {!lsGone && <LoadingScreen onComplete={() => setLsGone(true)} dataReady={ready} />}
      {ready && (
        <div className="flex flex-col w-full">
          {/* ── 1. Hero ─────────────────────────────────────────── */}
          {heroBanner && (
            <section className="relative w-full lg:h-[720px] overflow-hidden bg-[#F1ECE4] flex flex-col lg:block">
              {/* Petit écran : la photo passe sous le texte. Grand écran : elle occupe la droite et se fond à gauche. */}
              {(heroImage || prevImage) && (
                <div className="relative order-last h-[360px] sm:h-[440px] lg:absolute lg:inset-0 lg:h-auto overflow-hidden">
                  {/* La bannière précédente reste dessous pendant que la nouvelle entre. */}
                  {prevImage && prevImage !== heroImage && (
                    <img
                      key={`prev-${slide.prev}`}
                      className="maloo-hero-media absolute inset-0 w-full h-full object-cover object-[70%_50%]"
                      alt=""
                      src={prevImage}
                    />
                  )}
                  {heroImage && (
                    <img
                      key={`hero-${slide.idx}`}
                      className={`maloo-hero-media absolute inset-0 w-full h-full object-cover object-[70%_50%] ${
                        animate ? transitionClass(heroBanner, slide.dir) : ''
                      }`}
                      style={heroBanner?.animation === 'ken-burns' ? { animationDuration: `${heroSeconds + 1.5}s` } : undefined}
                      alt=""
                      src={heroImage}
                    />
                  )}
                </div>
              )}

              <div className="relative z-10 lg:h-full max-w-[1440px] w-full mx-auto px-6 lg:px-20 pt-36 pb-16 lg:py-0 flex items-center">
                <div key={`text-${slide.idx}`} className={`${longTitle ? 'max-w-[720px]' : 'max-w-[640px]'} lg:pt-16 ${animate ? 'maloo-rise' : ''}`}>
                  {hasText(content?.heroEyebrow) && <span className="maloo-eyebrow mb-7">{content.heroEyebrow}</span>}
                  {hasText(heroBanner.titre) && (
                    <h1
                      className={`maloo-display maloo-balance leading-[1.02] mb-8 ${
                        longTitle ? 'text-[32px] sm:text-[44px] lg:text-[56px]' : 'text-[38px] sm:text-[52px] lg:text-[72px]'
                      }`}
                    >
                      {heroBanner.titre}
                    </h1>
                  )}
                  {hasText(heroBanner.sousTitre) && (
                    <p className="maloo-lede max-w-[360px] mb-10">{heroBanner.sousTitre}</p>
                  )}
                  {hasText(heroBanner.ctaTexte) && (
                    <button type="button" onClick={() => goTo(resolveLink(heroBanner.ctaLien, '/produits'))} className="maloo-btn">
                      {heroBanner.ctaTexte}
                      <Arrow />
                    </button>
                  )}
                </div>

                {heroBanners.length > 1 && (
                  <div className="absolute left-6 lg:left-20 bottom-5 lg:bottom-12 flex items-center gap-5" aria-label="Bannières">
                    <span className="maloo-eyebrow text-[10px] tabular-nums">
                      {pad(slide.idx + 1)} / {pad(heroBanners.length)}
                    </span>
                    <div className="flex items-center gap-2">
                      {heroBanners.map((b, i) => (
                        <button
                          key={b.id ?? i}
                          type="button"
                          onClick={() => showSlide(i, i < slide.idx ? -1 : 1)}
                          aria-label={`Bannière ${i + 1}${b.titre ? ` — ${b.titre}` : ''}`}
                          aria-current={i === slide.idx}
                          className="py-3 group"
                        >
                          <span className="block w-10 h-px bg-on-surface/25 overflow-hidden group-hover:bg-on-surface/50 transition-colors">
                            {i === slide.idx && (
                              <span
                                key={`bar-${slide.idx}`}
                                className={`block h-full bg-on-surface ${animate ? 'maloo-progress' : ''}`}
                                style={{ animationDuration: `${heroSeconds}s` }}
                              />
                            )}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {heroWords.length > 0 && (
                <div className="hidden lg:block absolute top-[160px] right-20">
                  <div className="maloo-stack text-on-surface/75">
                    {heroWords.map((w, i) => (
                      <span key={`${w}-${i}`}>{w}</span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ── 1b. Collections (grille bento du back-office) ───── */}
          {collections.length > 0 && <CollectionsSection collections={collections} />}

          {/* ── 2. Pièces choisies ──────────────────────────────── */}
          {featured.length > 0 && (
            <section className="w-full bg-surface pt-16 lg:pt-20 pb-16 lg:pb-16" id="selection">
              <div className="max-w-[1440px] mx-auto px-6 lg:px-20">
                <div className="flex items-center justify-between gap-6 mb-7 lg:mb-8">
                  <span className="maloo-eyebrow">{content?.productsEyebrow || 'Pièces choisies'}</span>
                  <Link to="/produits" className="maloo-link">
                    Voir tout
                    <Arrow />
                  </Link>
                </div>
                <div
                  className={`grid grid-cols-2 gap-x-4 lg:gap-x-[22px] gap-y-10 lg:gap-y-14 ${
                    fourColumns ? 'lg:grid-cols-4' : 'sm:grid-cols-3'
                  }`}
                >
                  {featured.map((product) => (
                    <ProductTile key={product.id} product={product} />
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* ── 2b. Univers (catégories choisies) ──────────────── */}
          {universes.length > 0 && (
            <section className="w-full bg-surface pt-4 pb-16 lg:pb-24" id="univers">
              <div className="max-w-[1440px] mx-auto px-6 lg:px-20">
                <div className="flex items-end justify-between gap-6 mb-7 lg:mb-9">
                  <div>
                    {hasText(homePage.categoriesEyebrow) && (
                      <span className="maloo-eyebrow">{homePage.categoriesEyebrow}</span>
                    )}
                    {hasText(homePage.categoriesTitle) && (
                      <h2 className="maloo-display maloo-balance text-[28px] sm:text-[34px] lg:text-[40px] leading-[1.08] mt-5">
                        {homePage.categoriesTitle}
                      </h2>
                    )}
                  </div>
                  <Link to="/produits" className="maloo-link shrink-0">
                    Toute la boutique
                    <Arrow />
                  </Link>
                </div>
                <div
                  className={`grid grid-cols-1 gap-x-5 lg:gap-x-[22px] gap-y-10 ${
                    universes.length >= 4
                      ? 'sm:grid-cols-2 lg:grid-cols-4'
                      : universes.length === 2
                        ? 'sm:grid-cols-2'
                        : 'sm:grid-cols-3'
                  }`}
                >
                  {universes.map((cat) => (
                    <Link key={cat.id} to={cat.href} className="group block">
                      <div className="relative aspect-[4/5] overflow-hidden bg-[#ECE6DC]">
                        {cat.imageUrl ? (
                          <img
                            src={cat.imageUrl}
                            alt={cat.nom}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center text-on-surface-variant/50">
                            <span className="material-symbols-outlined" style={{ fontSize: 40 }}>weekend</span>
                          </div>
                        )}
                      </div>
                      <div className="pt-5 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          {cat.parentNom && (
                            <span className="block font-label text-[10px] uppercase tracking-[0.34em] text-on-surface-variant mb-2">
                              {cat.parentNom}
                            </span>
                          )}
                          <h3 className="font-headline text-[19px] leading-[1.25] tracking-[0.02em] text-on-surface">{cat.nom}</h3>
                        </div>
                        <span className="material-symbols-outlined text-on-surface/70 mt-0.5 transition-transform duration-300 group-hover:translate-x-1">
                          arrow_forward
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* ── 3. Offre (bannière « Section Promo ») ───────────── */}
          {promoBanner && (
            <section className="w-full bg-[#EFE8DD]" id="offre">
              <div className={`max-w-[1440px] mx-auto grid grid-cols-1 ${promoImage ? 'lg:grid-cols-2' : ''}`}>
                <div
                  className={`px-6 lg:px-20 py-16 lg:py-20 flex flex-col justify-center ${
                    promoImage ? '' : 'items-center text-center'
                  }`}
                >
                  <span className="maloo-eyebrow mb-6">Offre du moment</span>
                  {hasText(promoBanner.titre) && (
                    <h2 className="maloo-display maloo-balance text-[30px] sm:text-[38px] lg:text-[44px] leading-[1.08] mb-6">
                      {promoBanner.titre}
                    </h2>
                  )}
                  {hasText(promoBanner.sousTitre) && (
                    <p className="maloo-lede max-w-[460px] mb-10">{promoBanner.sousTitre}</p>
                  )}
                  {hasText(promoBanner.ctaTexte) && (
                    <div>
                      <button
                        type="button"
                        onClick={() => goTo(resolveLink(promoBanner.ctaLien, '/produits'))}
                        className="maloo-btn"
                      >
                        {promoBanner.ctaTexte}
                        <Arrow />
                      </button>
                    </div>
                  )}
                </div>
                {promoImage && (
                  <div className="relative h-[320px] sm:h-[420px] lg:h-auto lg:min-h-[460px] overflow-hidden">
                    <img className="absolute inset-0 w-full h-full object-cover" alt="" src={promoImage} loading="lazy" />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ── 4. Atelier ──────────────────────────────────────── */}
          {showStudio && (
            <section className="w-full bg-surface grid grid-cols-1 lg:grid-cols-[58%_42%] scroll-mt-24" id="atelier">
              <div className="relative h-[440px] sm:h-[520px] lg:h-[620px] bg-surface-container overflow-hidden">
                {hasText(content?.manifestoImageUrl) && (
                  <img className="absolute inset-0 w-full h-full object-cover" alt="" src={content.manifestoImageUrl} loading="lazy" />
                )}
                {studioWords.length > 0 && (
                  <>
                    <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 to-transparent" />
                    <div className="absolute left-6 lg:left-20 bottom-10 lg:bottom-14 maloo-stack text-maloo-ivory">
                      {studioWords.map((w, i) => (
                        <span key={`${w}-${i}`}>{w}</span>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div className="flex flex-col justify-center px-6 py-16 lg:py-0 lg:pl-[60px] lg:pr-20">
                {hasText(content?.manifestoCaptionTitle) && (
                  <span className="maloo-eyebrow mb-6">{content.manifestoCaptionTitle}</span>
                )}
                {hasText(content?.manifestoTitle) && (
                  <h2 className="maloo-display maloo-balance text-[30px] sm:text-[38px] lg:text-[46px] leading-[1.08] mb-8">
                    {content.manifestoTitle}
                  </h2>
                )}
                {hasText(content?.manifestoBody) && <p className="maloo-lede max-w-[440px] mb-10">{content.manifestoBody}</p>}
                <div>
                  <button
                    type="button"
                    onClick={() => goTo(resolveLink(content?.manifestoCtaLink, '/produits'))}
                    className="maloo-btn"
                  >
                    {content?.manifestoCtaText || 'Découvrir la collection'}
                    <Arrow />
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </>
  )
}
