import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import LoadingScreen from '../components/LoadingScreen'
import { useFoAppearance } from '../context/AppearanceContext'
import { useHomeContent } from '../context/HomeContentContext'
import { useCart } from '../context/CartContext'

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

function pickImage(item) {
  return item?.imageUrl || item?.bannerUrl || item?.mobileImageUrl || null
}

function stripSlug(slug) {
  return String(slug || '').replace(/^\//, '')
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

function hasValidPrice(value) {
  return Number.isFinite(Number(value)) && Number(value) > 0
}

function formatPrice(value) {
  if (!hasValidPrice(value)) return null
  return `${Number(value).toLocaleString('fr-TN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} DT`
}

function productPrice(p) {
  const sale = Number(p?.salePrice)
  const promo = Number(p?.promoPrice)
  if (p?.promoActive && hasValidPrice(promo) && (!hasValidPrice(sale) || promo < sale)) return promo
  if (hasValidPrice(sale)) return sale
  if (p?.variants?.length) {
    const prices = p.variants.map((v) => Number(v.price)).filter(hasValidPrice)
    if (prices.length) return Math.min(...prices)
  }
  return null
}

function productBadge(p) {
  if (p?.badgeNouveau) return { label: 'Nouveauté', tone: 'new' }
  if (p?.badgeExclusif) return { label: 'Édition Limitée', tone: 'muted' }
  if (p?.badgeBestSeller) return { label: 'Best-Seller', tone: 'muted' }
  if (p?.badgePromo) return { label: 'Promo', tone: 'new' }
  return null
}

function swatches(p) {
  const fromVariants = (p?.variants || []).map((v) => v.colorSwatch).filter(Boolean)
  if (fromVariants.length) return [...new Set(fromVariants)].slice(0, 4)
  const colors = String(p?.colors || '')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => /^#?[0-9A-Fa-f]{6}$/.test(c))
    .map((c) => (c.startsWith('#') ? c : `#${c}`))
  return colors.slice(0, 4)
}

export default function Home() {
  const navigate = useNavigate()
  const { animations } = useFoAppearance()
  const { content, loaded: contentLoaded } = useHomeContent()
  const { addToCart } = useCart()
  const [heroBanners, setHeroBanners] = useState([])
  const [heroIdx, setHeroIdx] = useState(0)
  const [categories, setCategories] = useState([])
  const [lsGone, setLsGone] = useState(false)
  const [dataReady, setDataReady] = useState(false)
  const [productFilter, setProductFilter] = useState('all')

  useEffect(() => {
    let segment = ''
    try {
      const userStr = localStorage.getItem('user')
      if (userStr) segment = JSON.parse(userStr)?.segmentName || ''
    } catch {
      /* ignore */
    }

    const bannersP = fetch(
      `${API}/public/banners?position=HOMEPAGE_HERO${segment ? `&segment=${segment}` : ''}`,
    )
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((json) => {
        const list = (Array.isArray(json?.data) ? json.data : []).filter((b) => pickImage(b) || hasText(b.titre))
        if (list.length) {
          setHeroBanners([...list].sort((a, b) => (a.priorite ?? 99) - (b.priorite ?? 99)))
          setHeroIdx(0)
        }
      })
      .catch(() => {})

    const mapCats = (raw) => {
      const list = Array.isArray(raw) ? raw : raw?.data || []
      return list
        .filter((c) => c && hasText(c.nom) && hasText(c.slug) && c.parentId == null)
        .sort((a, b) => {
          const va = a.vedette ? 1 : 0
          const vb = b.vedette ? 1 : 0
          if (vb !== va) return vb - va
          return (a.menuPosition ?? a.displayOrder ?? 99) - (b.menuPosition ?? b.displayOrder ?? 99)
        })
        .slice(0, 2)
        .map((c) => ({
          key: c.id ?? stripSlug(c.slug),
          nom: c.nom,
          slug: stripSlug(c.slug),
          description: String(c.description || '').trim(),
          imageUrl: c.imageUrl || null,
          vedette: Boolean(c.vedette),
        }))
    }

    const catsP = Promise.all([
      fetch(`${API}/public/categories/homepage`).then((r) => (r.ok ? r.json() : [])),
      fetch(`${API}/public/categories/menu`).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([homepage, menu]) => {
        const fromHome = mapCats(homepage)
        setCategories(fromHome.length ? fromHome : mapCats(menu))
      })
      .catch(() => setCategories([]))

    Promise.all([bannersP, catsP]).finally(() => setDataReady(true))
  }, [])

  useEffect(() => {
    if (heroBanners.length <= 1) return
    const delay = Math.max(2, heroBanners[heroIdx]?.dureeSecondes || 5) * 1000
    const timer = setTimeout(() => setHeroIdx((i) => (i + 1) % heroBanners.length), delay)
    return () => clearTimeout(timer)
  }, [heroIdx, heroBanners])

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

  const addProduct = (product) => {
    const price = productPrice(product)
    if (!hasValidPrice(price)) {
      toast.info('Prix sur demande — contactez-nous pour commander.')
      return
    }
    if (product.stockStatus === 'Rupture' || Number(product.stock) <= 0) {
      toast.error('Produit en rupture de stock')
      return
    }
    addToCart(product, '', '', price, product.imageUrl, 1)
    toast.success('Pièce ajoutée avec succès à votre sélection')
  }

  const heroBanner = heroBanners[heroIdx] || null
  const heroImage = pickImage(heroBanner)
  const featured = content?.featuredProducts || []
  const filterLabels = [...new Set(featured.map((p) => p.parentCategoryNom || p.categoryNom).filter(Boolean))]
  const visibleProducts =
    productFilter === 'all'
      ? featured
      : featured.filter((p) => (p.parentCategoryNom || p.categoryNom) === productFilter)
  const benefits = (content?.benefits || []).filter((b) => hasText(b.title) || hasText(b.text))
  const reassurance = (content?.reassurance || []).filter((b) => hasText(b.title) || hasText(b.text))
  const hotspots = (content?.lookHotspots || []).filter((h) => h.product)
  const showLook = hasText(content?.lookImageUrl)
  const showUniverses = categories.length > 0
  const showManifesto =
    hasText(content?.manifestoTitle) ||
    hasText(content?.manifestoBody) ||
    hasText(content?.manifestoImageUrl) ||
    hasText(content?.manifestoQuote) ||
    benefits.length > 0
  const ready = dataReady && contentLoaded
  const animate = animations !== false

  return (
    <>
      {!lsGone && <LoadingScreen onComplete={() => setLsGone(true)} dataReady={ready} />}
      {ready && (
        <div className="flex flex-col w-full">
          {heroBanners.length > 0 && (
            <section className="relative w-full overflow-hidden bg-surface-container-low pt-space-lg pb-space-xl">
              <div className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg lg:gap-gutter items-center">
                  <div className="lg:col-span-6 flex flex-col items-start z-10">
                    {hasText(content?.heroEyebrow) && (
                      <div className="inline-flex items-center gap-space-xs px-space-md py-1.5 rounded-full bg-surface-container shadow-sm mb-space-md">
                        <span className="w-2 h-2 rounded-full bg-secondary" />
                        <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary">
                          {content.heroEyebrow}
                        </span>
                      </div>
                    )}
                    {hasText(heroBanner?.titre) && (
                      <h1 className="font-display-lg text-headline-lg lg:text-display-lg text-primary tracking-tight leading-[1.08] mb-space-md">
                        {heroBanner.titre}
                      </h1>
                    )}
                    {hasText(heroBanner?.sousTitre) && (
                      <p className="font-body-lg text-body-lg text-on-surface-variant max-w-xl leading-relaxed mb-space-lg">
                        {heroBanner.sousTitre}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-space-md w-full sm:w-auto">
                      {hasText(heroBanner?.ctaTexte) && (
                        <button
                          type="button"
                          onClick={() => goTo(resolveLink(heroBanner.ctaLien, '/produits'))}
                          className="w-full sm:w-auto px-space-lg py-space-sm bg-secondary text-on-secondary rounded-lg font-label-lg text-label-lg uppercase tracking-wider shadow-md hover:bg-primary-container transition-all text-center flex items-center justify-center gap-space-xs"
                        >
                          <span>{heroBanner.ctaTexte}</span>
                          <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                        </button>
                      )}
                      {hasText(content?.heroSecondaryCtaText) && (
                        <button
                          type="button"
                          onClick={() => goTo(resolveLink(content.heroSecondaryCtaLink, '#univers-phares'))}
                          className="w-full sm:w-auto px-space-lg py-space-sm bg-surface-container-lowest text-on-surface rounded-lg font-label-lg text-label-lg uppercase tracking-wider shadow-sm hover:bg-surface-container transition-colors text-center"
                        >
                          {content.heroSecondaryCtaText}
                        </button>
                      )}
                    </div>
                    {(hasText(content?.heroNoteTitle) || hasText(content?.heroNoteSubtitle)) && (
                      <div className="mt-space-xl pt-space-md flex items-center gap-space-lg">
                        <div>
                          {hasText(content.heroNoteTitle) && (
                            <p className="font-headline-sm text-headline-sm text-primary">{content.heroNoteTitle}</p>
                          )}
                          {hasText(content.heroNoteSubtitle) && (
                            <p className="font-body-sm text-body-sm text-on-surface-variant">
                              {content.heroNoteSubtitle}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-6 relative mt-space-lg lg:mt-0">
                    <div className="relative rounded-xl overflow-hidden shadow-xl bg-surface-container-high aspect-[4/3] lg:aspect-[5/4]">
                      {heroImage ? (
                        <img
                          key={`${heroIdx}-${heroImage}`}
                          className={`w-full h-full object-cover ${animate ? 'hero-fade' : ''}`}
                          alt={heroBanner?.titre || ''}
                          src={heroImage}
                        />
                      ) : null}
                      {(hasText(content?.heroBadgeTitle) || hasText(content?.heroBadgeSubtitle)) && (
                        <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-xs bg-surface/95 backdrop-blur-md p-space-md rounded-lg shadow-lg">
                          {hasText(content.heroBadgeTitle) && (
                            <p className="font-label-sm text-label-sm uppercase text-secondary tracking-wider">
                              {content.heroBadgeTitle}
                            </p>
                          )}
                          {hasText(content.heroBadgeSubtitle) && (
                            <p className="font-headline-sm text-headline-sm text-primary truncate leading-tight">
                              {content.heroBadgeSubtitle}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                    {(hasText(content?.heroPillTitle) || hasText(content?.heroPillText)) && (
                      <div className="hidden sm:block absolute -top-4 -right-4 bg-surface-container-lowest p-space-sm rounded-lg shadow-md max-w-[180px]">
                        {hasText(content.heroPillTitle) && (
                          <span className="font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant block mb-1">
                            {content.heroPillTitle}
                          </span>
                        )}
                        {hasText(content.heroPillText) && (
                          <p className="font-body-sm text-body-sm text-primary font-medium">{content.heroPillText}</p>
                        )}
                      </div>
                    )}
                    {heroBanners.length > 1 && (
                      <div className="absolute bottom-3 right-4 flex gap-1.5 z-10">
                        {heroBanners.map((_, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setHeroIdx(i)}
                            className={`h-1.5 rounded-full ${i === heroIdx ? 'w-6 bg-primary' : 'w-2 bg-white/70'}`}
                            aria-label={`Bannière ${i + 1}`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {showUniverses && (
            <section className="w-full py-space-xl bg-surface" id="univers-phares">
              <div className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin">
                <div className="flex flex-col md:flex-row md:items-end justify-between mb-space-lg gap-space-sm">
                  <div>
                    {hasText(content?.universesEyebrow) && (
                      <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary block mb-space-xs">
                        {content.universesEyebrow}
                      </span>
                    )}
                    {hasText(content?.universesTitle) && (
                      <h2 className="font-headline-lg text-headline-lg text-primary">{content.universesTitle}</h2>
                    )}
                  </div>
                  {hasText(content?.universesIntro) && (
                    <p className="font-body-md text-body-md text-on-surface-variant max-w-md">{content.universesIntro}</p>
                  )}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-space-lg">
                  {categories.map((cat) => (
                    <div
                      key={cat.key}
                      className="group relative rounded-xl overflow-hidden bg-surface-container-low shadow-md hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden bg-surface-container">
                        {cat.imageUrl && (
                          <img
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                            alt={cat.nom}
                            src={cat.imageUrl}
                          />
                        )}
                        {cat.vedette && (
                          <span className="absolute top-4 left-4 bg-surface/90 backdrop-blur-sm text-primary font-label-sm text-label-sm uppercase tracking-widest px-space-sm py-1 rounded flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]">star</span>
                            Vedette
                          </span>
                        )}
                      </div>
                      <div className="p-space-lg flex flex-col flex-1 justify-between bg-surface-container-low">
                        <div>
                          <h3 className="font-headline-md text-headline-md text-primary mt-space-xs mb-space-xs">
                            {cat.nom}
                          </h3>
                          {hasText(cat.description) && (
                            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                              {cat.description}
                            </p>
                          )}
                        </div>
                        <div className="mt-space-md pt-space-sm">
                          <Link
                            to={`/produits/${cat.slug}`}
                            className="font-label-lg text-label-lg uppercase tracking-wider text-primary flex items-center gap-space-xs group-hover:text-secondary transition-colors"
                          >
                            <span>Voir {cat.nom}</span>
                            <span className="material-symbols-outlined text-[18px] group-hover:translate-x-1 transition-transform">
                              arrow_forward
                            </span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {featured.length > 0 && (
            <section className="w-full py-space-xl bg-surface-container-low" id="selection-saison">
              <div className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin">
                <div className="flex flex-col md:flex-row md:items-end justify-between mb-space-lg gap-space-sm">
                  <div>
                    {hasText(content?.productsEyebrow) && (
                      <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary block mb-space-xs">
                        {content.productsEyebrow}
                      </span>
                    )}
                    {hasText(content?.productsTitle) && (
                      <h2 className="font-headline-lg text-headline-lg text-primary">{content.productsTitle}</h2>
                    )}
                  </div>
                  {filterLabels.length > 1 && (
                    <div className="flex items-center gap-space-sm flex-wrap">
                      <button
                        type="button"
                        onClick={() => setProductFilter('all')}
                        className={`px-space-md py-1.5 rounded-full font-label-md text-label-md uppercase tracking-wider ${
                          productFilter === 'all'
                            ? 'bg-primary-container text-on-primary'
                            : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
                        }`}
                      >
                        Tous
                      </button>
                      {filterLabels.map((label) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setProductFilter(label)}
                          className={`px-space-md py-1.5 rounded-full font-label-md text-label-md uppercase tracking-wider ${
                            productFilter === label
                              ? 'bg-primary-container text-on-primary'
                              : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md lg:gap-space-lg">
                  {visibleProducts.map((product) => {
                    const badge = productBadge(product)
                    const price = formatPrice(productPrice(product))
                    const colors = swatches(product)
                    return (
                      <div
                        key={product.id}
                        className="product-card group flex flex-col bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300"
                      >
                        <div className="relative aspect-[4/5] overflow-hidden bg-surface-container">
                          {product.imageUrl && (
                            <Link to={`/produit/${product.slug}`}>
                              <img
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                                alt={product.nom}
                                src={product.imageUrl}
                              />
                            </Link>
                          )}
                          {badge && (
                            <span
                              className={`absolute top-3 left-3 font-label-sm text-label-sm uppercase tracking-widest px-2.5 py-1 rounded ${
                                badge.tone === 'new'
                                  ? 'bg-secondary text-on-secondary'
                                  : 'bg-surface-container-highest text-primary'
                              }`}
                            >
                              {badge.label}
                            </span>
                          )}
                        </div>
                        <div className="p-space-md flex flex-col flex-1 justify-between">
                          <div>
                            {hasText(product.categoryNom) && (
                              <p className="font-body-sm text-body-sm text-on-surface-variant">{product.categoryNom}</p>
                            )}
                            <Link to={`/produit/${product.slug}`}>
                              <h3 className="font-headline-sm text-headline-sm text-primary mt-1 mb-2 group-hover:text-secondary transition-colors">
                                {product.nom}
                              </h3>
                            </Link>
                            {colors.length > 0 && (
                              <div className="flex items-center gap-2 mb-space-sm">
                                {colors.map((c) => (
                                  <span
                                    key={c}
                                    className="w-4 h-4 rounded-full ring-1 ring-outline-variant"
                                    style={{ backgroundColor: c }}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="pt-space-xs flex items-center justify-between gap-space-xs">
                            {price && (
                              <span className="font-label-lg text-label-lg font-bold text-on-surface">{price}</span>
                            )}
                            <button
                              className="px-space-md py-2 bg-primary-container hover:bg-primary text-on-primary rounded font-label-sm text-label-sm uppercase tracking-wider flex items-center gap-1 transition-all"
                              type="button"
                              onClick={() => addProduct(product)}
                            >
                              <span className="material-symbols-outlined text-[16px]">shopping_bag</span>
                              <span>Ajouter</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </section>
          )}

          {showManifesto && (
            <section className="w-full py-space-xl bg-surface relative overflow-hidden" id="savoir-faire">
              <div className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin">
                <div
                  className={`mb-space-xl ${
                    hasText(content?.manifestoImageUrl)
                      ? 'grid grid-cols-1 lg:grid-cols-2 gap-space-lg items-center'
                      : 'text-center max-w-2xl mx-auto'
                  }`}
                >
                  {hasText(content?.manifestoImageUrl) && (
                    <div className="relative rounded-xl overflow-hidden shadow-xl bg-surface-container-high aspect-[4/3]">
                      <img
                        className="w-full h-full object-cover"
                        alt={content.manifestoTitle || ''}
                        src={content.manifestoImageUrl}
                      />
                      {hasText(content?.manifestoCaptionText) && (
                        <div className="absolute bottom-4 left-4 right-4 sm:right-auto bg-surface/95 backdrop-blur-md p-space-sm rounded-lg shadow-lg">
                          <p className="font-label-sm text-label-sm uppercase tracking-wider text-secondary">
                            {content.manifestoCaptionText}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  <div>
                    {hasText(content?.manifestoCaptionTitle) && (
                      <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary block mb-space-xs">
                        {content.manifestoCaptionTitle}
                      </span>
                    )}
                    {hasText(content?.manifestoTitle) && (
                      <h2 className="font-headline-lg text-headline-lg text-primary mb-space-sm">
                        {content.manifestoTitle}
                      </h2>
                    )}
                    {hasText(content?.manifestoBody) && (
                      <p className="font-body-lg text-body-lg text-on-surface-variant">{content.manifestoBody}</p>
                    )}
                    {hasText(content?.manifestoQuote) && (
                      <blockquote className="mt-space-md font-headline-sm text-headline-sm text-primary italic">
                        {content.manifestoQuote}
                      </blockquote>
                    )}
                    {hasText(content?.manifestoCtaText) && (
                      <button
                        type="button"
                        onClick={() => goTo(resolveLink(content.manifestoCtaLink, '/produits'))}
                        className="mt-space-lg inline-flex items-center gap-space-xs px-space-lg py-space-sm bg-secondary text-on-secondary rounded-lg font-label-lg text-label-lg uppercase tracking-wider shadow-md hover:bg-primary-container"
                      >
                        <span>{content.manifestoCtaText}</span>
                        <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                      </button>
                    )}
                  </div>
                </div>
                {benefits.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-space-lg">
                    {benefits.map((item) => (
                      <div
                        key={item.id}
                        className="bg-surface-container-low rounded-xl p-space-lg flex flex-col items-start shadow-sm hover:shadow-md transition-shadow"
                      >
                        {hasText(item.icon) && (
                          <div className="w-12 h-12 rounded-lg bg-surface-container-high flex items-center justify-center text-primary-container mb-space-md">
                            <span className="material-symbols-outlined text-[26px]">{item.icon}</span>
                          </div>
                        )}
                        {hasText(item.title) && (
                          <h3 className="font-headline-sm text-headline-sm text-primary mb-space-xs">{item.title}</h3>
                        )}
                        {hasText(item.text) && (
                          <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{item.text}</p>
                        )}
                        {hasText(item.caption) && (
                          <div className="mt-space-md pt-space-sm text-secondary font-label-sm text-label-sm uppercase tracking-wider flex items-center gap-1">
                            <span>{item.caption}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {showLook && (
            <section className="w-full py-space-xl bg-surface-container-low" id="shop-the-look">
              <div className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin">
                <div className="flex flex-col md:flex-row md:items-end justify-between mb-space-lg gap-space-sm">
                  <div>
                    {hasText(content?.lookEyebrow) && (
                      <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary block mb-space-xs">
                        {content.lookEyebrow}
                      </span>
                    )}
                    {hasText(content?.lookTitle) && (
                      <h2 className="font-headline-lg text-headline-lg text-primary">{content.lookTitle}</h2>
                    )}
                  </div>
                </div>
                <div className="relative w-full rounded-2xl overflow-hidden shadow-xl bg-surface-container-high aspect-[16/10] md:aspect-[21/9]">
                  <img className="w-full h-full object-cover" alt={content.lookTitle || ''} src={content.lookImageUrl} />
                  {hotspots.map((spot) => (
                    <div
                      key={spot.id}
                      className="absolute -translate-x-1/2 -translate-y-1/2 group"
                      style={{ left: `${spot.xPercent}%`, top: `${spot.yPercent}%` }}
                    >
                      <button
                        type="button"
                        aria-label={spot.product.nom}
                        className="relative w-8 h-8 rounded-full bg-secondary text-on-secondary shadow-lg flex items-center justify-center hover:scale-110 transition-transform"
                      >
                        <span className="material-symbols-outlined text-[18px]">add</span>
                      </button>
                      <div className="opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-all duration-300 absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-64 bg-surface/95 backdrop-blur-md p-space-sm rounded-lg shadow-xl z-30">
                        <div className="flex items-center gap-space-xs">
                          {spot.product.imageUrl && (
                            <div className="w-12 h-12 rounded bg-surface-container shrink-0 overflow-hidden">
                              <img className="w-full h-full object-cover" alt="" src={spot.product.imageUrl} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <h4 className="font-label-md text-label-md text-primary font-bold truncate">
                              {spot.product.nom}
                            </h4>
                            {formatPrice(productPrice(spot.product)) && (
                              <p className="font-label-sm text-label-sm text-secondary font-bold">
                                {formatPrice(productPrice(spot.product))}
                              </p>
                            )}
                          </div>
                        </div>
                        <Link
                          to={`/produit/${spot.product.slug}`}
                          className="mt-2 block text-center py-1 bg-primary text-on-primary rounded font-label-sm text-label-sm uppercase tracking-wider hover:bg-primary-container"
                        >
                          Découvrir la pièce
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {reassurance.length > 0 && (
            <section className="w-full bg-surface-container py-space-lg shadow-sm" id="reassurance">
              <div className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md">
                  {reassurance.map((item) => (
                    <div key={item.id} className="flex items-center gap-space-sm p-space-sm rounded bg-surface/60">
                      {hasText(item.icon) && (
                        <div className="w-10 h-10 rounded-full bg-secondary-container/40 text-on-secondary-container flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                        </div>
                      )}
                      <div>
                        {hasText(item.title) && (
                          <h4 className="font-label-md text-label-md uppercase tracking-wider text-primary font-bold">
                            {item.title}
                          </h4>
                        )}
                        {hasText(item.text) && (
                          <p className="font-body-sm text-body-sm text-on-surface-variant">{item.text}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </>
  )
}
