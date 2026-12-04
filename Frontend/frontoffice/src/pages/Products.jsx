import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import ProductTile from '../components/product/ProductTile'
import { usePageContent } from '../context/PageContentContext'
import { MALOO, useFoAppearance } from '../context/AppearanceContext'
import usePageMeta from '../utils/usePageMeta'
import { colorSwatches as resolveColorSwatches, hasValidPrice, productPrice } from '../utils/product'

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

function firstUrl(...values) {
  for (const value of values) {
    const url = typeof value === 'string' ? value.trim() : ''
    if (url) return url
  }
  return null
}

function firstText(...values) {
  for (const value of values) {
    const text = String(value || '').trim()
    if (text) return text
  }
  return ''
}

function stripSlug(value) {
  return value ? value.replace(/^\//, '') : ''
}

export default function Products() {
  const navigate = useNavigate()
  const { categorySlug, subCategorySlug, collectionSlug } = useParams()
  // Textes de la page Boutique (Apparence → Pages) — s'appliquent à /produits ;
  // les pages catégorie et collection gardent leur nom, description et image.
  const { page: shop } = usePageContent('boutique')
  const advantages = (shop.advantages || []).filter((a) => firstText(a?.title, a?.text))

  const [categories, setCategories] = useState([])
  const [allProducts, setAllProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [collectionInfo, setCollectionInfo] = useState(null)

  const [selectedColors, setSelectedColors] = useState([])
  const [priceMax, setPriceMax] = useState(500)
  const [sortBy] = useState('nouveautes')
  const [currentPage, setCurrentPage] = useState(1)
  const [showFilterForm, setShowFilterForm] = useState(false)
  const ITEMS_PER_PAGE = 8

  useEffect(() => {
    axios
      .get(`${API}/public/categories/menu`)
      .then((res) => setCategories(res.data || []))
      .catch(() => {})
  }, [])

  const { parentCat, subCat, pageTitle, pageEyebrow, pageDescription, heroImage } = useMemo(() => {
    if (collectionSlug) {
      return {
        parentCat: null,
        subCat: null,
        pageTitle: collectionInfo?.nom || 'Collection',
        pageEyebrow: 'Collection',
        pageDescription: firstText(collectionInfo?.description),
        heroImage: firstUrl(collectionInfo?.bannerUrl, collectionInfo?.imageUrl),
      }
    }

    let parent = null
    let sub = null
    if (categories.length && categorySlug) {
      parent = categories.find((c) => stripSlug(c.slug) === categorySlug) || null
      if (parent && subCategorySlug) {
        sub = (parent.children || []).find((c) => stripSlug(c.slug) === subCategorySlug) || null
      }
    }

    return {
      parentCat: parent,
      subCat: sub,
      pageTitle: sub?.nom || parent?.nom || (categorySlug ? 'Boutique' : firstText(shop.title, 'Boutique')),
      pageEyebrow: sub && parent ? parent.nom : categorySlug ? 'Catégorie' : firstText(shop.eyebrow),
      pageDescription: categorySlug ? firstText(sub?.description, parent?.description) : firstText(shop.intro),
      heroImage: categorySlug ? firstUrl(sub?.imageUrl, parent?.imageUrl) : firstUrl(shop.imageUrl),
    }
  }, [categories, categorySlug, subCategorySlug, collectionSlug, collectionInfo, shop])

  // SEO de la collection (Meta Title / Meta Description du back-office, sinon nom et description)
  const { brandName } = useFoAppearance()
  usePageMeta(
    collectionSlug && collectionInfo
      ? {
          title: firstText(collectionInfo.metaTitle, `${collectionInfo.nom} — ${brandName || MALOO.brandName}`),
          description: firstText(collectionInfo.metaDescription, collectionInfo.description),
          image: firstUrl(collectionInfo.bannerUrl, collectionInfo.imageUrl),
        }
      : {},
  )

  useEffect(() => {
    if (collectionSlug) {
      setLoading(true)
      setCurrentPage(1)
      Promise.all([
        axios.get(`${API}/public/products/collection/${collectionSlug}`),
        axios.get(`${API}/public/collections/slug/${collectionSlug}`),
      ])
        .then(([prodRes, colRes]) => {
          setAllProducts(prodRes.data || [])
          setCollectionInfo(colRes.data || null)
        })
        .catch(() => {
          setAllProducts([])
          setCollectionInfo(null)
        })
        .finally(() => setLoading(false))
      return
    }

    setCollectionInfo(null)
    if (!categories.length && categorySlug) return

    setLoading(true)
    setCurrentPage(1)

    let url = `${API}/public/products`
    if (subCat) url = `${API}/public/products/category/${subCat.id}`
    else if (parentCat) url = `${API}/public/products/parent-category/${parentCat.id}`

    axios
      .get(url)
      .then((res) => setAllProducts(res.data || []))
      .catch(() => setAllProducts([]))
      .finally(() => setLoading(false))
  }, [parentCat, subCat, categories.length, categorySlug, collectionSlug])

  const availableColors = useMemo(() => {
    const map = new Map()
    allProducts.forEach((p) => {
      resolveColorSwatches(p).forEach((c) => {
        if (!map.has(c)) map.set(c, c)
      })
    })
    return [...map.keys()].slice(0, 12)
  }, [allProducts])

  const maxProductPrice = useMemo(() => {
    if (!allProducts.length) return 150
    const prices = allProducts.map(productPrice).filter(hasValidPrice)
    if (!prices.length) return 150
    const max = Math.max(...prices)
    return Math.max(Math.ceil(max / 10) * 10, 50)
  }, [allProducts])

  useEffect(() => {
    setPriceMax(maxProductPrice)
  }, [maxProductPrice])

  const explorerCategories = useMemo(() => {
    if (parentCat?.children?.length) return parentCat.children.slice(0, 6)
    return categories.slice(0, 6)
  }, [parentCat, categories])

  const productCountByCategoryId = useMemo(() => {
    const counts = new Map()
    allProducts.forEach((p) => {
      if (p.categoryId != null) {
        counts.set(p.categoryId, (counts.get(p.categoryId) || 0) + 1)
      }
      if (p.parentCategoryId != null && p.parentCategoryId !== p.categoryId) {
        counts.set(p.parentCategoryId, (counts.get(p.parentCategoryId) || 0) + 1)
      }
    })
    return counts
  }, [allProducts])

  const filteredProducts = useMemo(() => {
    let items = [...allProducts]

    if (selectedColors.length > 0) {
      items = items.filter((p) => {
        const swatches = resolveColorSwatches(p)
        const colorText = (p.colors || '').toLowerCase()
        return selectedColors.some(
          (c) => swatches.includes(c) || colorText.includes(String(c).toLowerCase()),
        )
      })
    }

    items = items.filter((p) => {
      const price = productPrice(p)
      if (!hasValidPrice(price)) return true
      return price <= priceMax
    })

    if (sortBy === 'prix-asc') {
      items.sort((a, b) => (productPrice(a) ?? Infinity) - (productPrice(b) ?? Infinity))
    } else if (sortBy === 'prix-desc') {
      items.sort((a, b) => (productPrice(b) ?? 0) - (productPrice(a) ?? 0))
    } else if (sortBy === 'nouveautes') {
      items.sort((a, b) => (b.badgeNouveau === a.badgeNouveau ? 0 : b.badgeNouveau ? 1 : -1))
    }

    return items
  }, [allProducts, selectedColors, priceMax, sortBy])

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE))
  const paginated = filteredProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  )

  const toggleColor = (color) => {
    setSelectedColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color],
    )
    setCurrentPage(1)
  }

  const goCategory = (cat) => {
    if (!cat) {
      navigate('/produits')
      return
    }
    const slug = stripSlug(cat.slug)
    if (parentCat?.children?.length) {
      navigate(`/produits/${stripSlug(parentCat.slug)}/${slug}`)
    } else {
      navigate(`/produits/${slug}`)
    }
    setCurrentPage(1)
  }

  const resetFilters = () => {
    setSelectedColors([])
    setPriceMax(maxProductPrice)
    setCurrentPage(1)
  }

  return (
    <main className="bg-surface text-on-surface font-body text-body-md overflow-x-hidden">
      {/* Page heading */}
      <section className="border-b border-outline-variant/70">
        <div
          className={`max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin grid grid-cols-1 ${
            heroImage ? 'lg:grid-cols-12' : ''
          } gap-10 items-end py-14 lg:py-20`}
        >
          <div className={heroImage ? 'lg:col-span-6' : 'max-w-3xl'}>
            {pageEyebrow && <span className="maloo-eyebrow mb-5">{pageEyebrow}</span>}
            <h1 className="maloo-display text-[48px] leading-[1] lg:text-[76px]">{pageTitle}</h1>
            {pageDescription && (
              <p className="mt-6 font-body-lg text-body-lg text-on-surface-variant max-w-xl">{pageDescription}</p>
            )}
          </div>
          {heroImage && (
            <div className="lg:col-span-5 lg:col-start-8">
              <div className="relative overflow-hidden bg-surface-container aspect-[4/3]">
                <img alt={pageTitle} className="absolute inset-0 w-full h-full object-cover" src={heroImage} />
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin">
        {/* Category rail + filter toggle */}
        <div className="sticky top-[84px] z-30 bg-surface/95 backdrop-blur-sm border-b border-outline-variant/70 -mx-gutter-mobile px-gutter-mobile lg:mx-0 lg:px-0">
          <div className="flex items-center justify-between gap-6 h-16">
            <div className="flex items-center gap-7 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => goCategory(null)}
                className={`shrink-0 font-label-md text-label-md uppercase transition-colors ${
                  !categorySlug && !collectionSlug ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Tout
              </button>
              {explorerCategories.map((cat) => {
                const slug = stripSlug(cat.slug)
                const active = parentCat?.children?.length
                  ? stripSlug(subCat?.slug || '') === slug
                  : stripSlug(categorySlug || '') === slug
                const count = productCountByCategoryId.get(cat.id)
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => goCategory(cat)}
                    className={`shrink-0 font-label-md text-label-md uppercase transition-colors ${
                      active
                        ? 'text-on-surface underline underline-offset-[10px] decoration-1'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {cat.nom}
                    {count ? <sup className="ml-1 text-[9px] tracking-normal">{count}</sup> : null}
                  </button>
                )
              })}
            </div>
            <div className="flex items-center gap-6 shrink-0">
              <span className="hidden sm:inline text-[12px] text-on-surface-variant">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'coussin' : 'coussins'}
              </span>
              <button
                type="button"
                onClick={() => setShowFilterForm(true)}
                className="inline-flex items-center gap-2 font-label-md text-label-md uppercase text-on-surface"
              >
                <span className="material-symbols-outlined text-[18px]">tune</span>
                Filtrer
                {(selectedColors.length > 0 || priceMax < maxProductPrice) && (
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Filters drawer */}
        {showFilterForm && (
          <div
            className="fixed inset-0 z-[80] flex justify-end bg-maloo-midnight/30 backdrop-blur-[2px]"
            onClick={() => setShowFilterForm(false)}
            role="presentation"
          >
            <form
              className="h-full w-full max-w-sm bg-surface p-8 flex flex-col gap-10 overflow-y-auto maloo-rise"
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault()
                setCurrentPage(1)
                setShowFilterForm(false)
                document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="maloo-display text-[32px]">Filtrer</h2>
                <button
                  type="button"
                  onClick={() => setShowFilterForm(false)}
                  className="p-1 text-on-surface"
                  aria-label="Fermer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div>
                <p className="maloo-eyebrow mb-5">Prix maximum</p>
                <input
                  type="range"
                  min={0}
                  max={maxProductPrice}
                  value={priceMax}
                  onChange={(e) => setPriceMax(Number(e.target.value))}
                  className="w-full accent-[#803407] cursor-pointer"
                />
                <div className="flex justify-between mt-3 text-[13px] text-on-surface-variant">
                  <span>0 DT</span>
                  <span className="text-on-surface">
                    {priceMax >= maxProductPrice ? `${maxProductPrice} DT et +` : `${priceMax} DT`}
                  </span>
                </div>
              </div>

              {availableColors.length > 0 && (
                <div>
                  <p className="maloo-eyebrow mb-5">Coloris</p>
                  <div className="flex flex-wrap gap-3">
                    {availableColors.map((color) => {
                      const active = selectedColors.includes(color)
                      return (
                        <button
                          key={color}
                          type="button"
                          title={color}
                          aria-pressed={active}
                          onClick={() => toggleColor(color)}
                          className={`w-9 h-9 rounded-full border border-outline-variant transition-transform hover:scale-105 ${
                            active ? 'pd-color-swatch-active' : ''
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="mt-auto flex flex-col gap-3">
                <button type="submit" className="maloo-btn w-full">
                  Voir les coussins
                </button>
                <button type="button" onClick={resetFilters} className="maloo-link self-center">
                  Réinitialiser
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Product grid */}
        <div id="catalog" className="pt-12 pb-20 scroll-mt-40">
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-14 lg:gap-x-8">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i}>
                  <div className="product-card-skeleton__media" />
                  <div className="mt-5 h-4 w-2/3 mx-auto bg-surface-container animate-pulse" />
                  <div className="mt-2 h-3 w-1/3 mx-auto bg-surface-container animate-pulse" />
                </div>
              ))}
            </div>
          ) : paginated.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-28 gap-5 text-center">
              <p className="maloo-display text-[34px]">Aucun coussin ne correspond.</p>
              <button type="button" onClick={resetFilters} className="maloo-link">
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-14 lg:gap-x-8">
              {paginated.map((product) => (
                <ProductTile key={product.id} product={product} />
              ))}
            </div>
          )}

          {!loading && totalPages > 1 && (
            <nav className="flex items-center justify-center gap-6 pt-16" aria-label="Pagination des produits">
              <button
                type="button"
                onClick={() => {
                  setCurrentPage((p) => Math.max(1, p - 1))
                  document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
                }}
                disabled={currentPage === 1}
                className="p-1 text-on-surface disabled:opacity-30"
                aria-label="Page précédente"
              >
                <span className="material-symbols-outlined">west</span>
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setCurrentPage(p)
                    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className={`text-[12px] tracking-[0.2em] pb-1 border-b ${
                    currentPage === p
                      ? 'text-on-surface border-on-surface'
                      : 'text-on-surface-variant border-transparent hover:text-on-surface'
                  }`}
                  aria-label={`Page ${p}`}
                  aria-current={currentPage === p ? 'page' : undefined}
                >
                  {String(p).padStart(2, '0')}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                  document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
                }}
                disabled={currentPage === totalPages}
                className="p-1 text-on-surface disabled:opacity-30"
                aria-label="Page suivante"
              >
                <span className="material-symbols-outlined">east</span>
              </button>
            </nav>
          )}
        </div>
      </div>

      {/* Advantages */}
      {shop.showAdvantages !== false && advantages.length > 0 && (
      <section className="border-t border-outline-variant/70">
        <div
          className={`max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin grid grid-cols-2 ${
            advantages.length >= 4 ? 'lg:grid-cols-4' : advantages.length === 3 ? 'lg:grid-cols-3' : ''
          } lg:divide-x divide-outline-variant/70`}
        >
          {advantages.map((item, i) => (
            <div key={`${item.title}-${i}`} className="flex flex-col items-center text-center gap-3 py-12 px-4">
              {item.icon && <span className="material-symbols-outlined text-[26px] text-secondary">{item.icon}</span>}
              <h4 className="font-label-md text-label-md uppercase text-on-surface">{item.title}</h4>
              <p className="font-body-sm text-body-sm text-on-surface-variant max-w-[220px]">{item.text}</p>
            </div>
          ))}
        </div>
      </section>
      )}
    </main>
  )
}
