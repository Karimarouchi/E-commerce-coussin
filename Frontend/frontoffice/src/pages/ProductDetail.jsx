import { useState, useEffect, useMemo } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { notifyCart, notifyFavorite } from '../components/ui/Toasts'
import axios from 'axios'
import { useCart } from '../context/CartContext'
import ProductTile from '../components/product/ProductTile'
import { usePageContent } from '../context/PageContentContext'
import { useWishlist } from '../context/WishlistContext'
import {
  formatDimension,
  formatPrice,
  hasValidPrice,
  isRealPromo,
  parseColorImages,
  splitVariantLabel,
} from '../utils/product'

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

/** Which cushion size suits which piece of furniture — replaces the clothing size guide. */
const DIMENSION_GUIDE = [
  ['40 × 40 cm', 'Fauteuil, chaise longue, lit d’enfant'],
  ['45 × 45 cm', 'Le format le plus polyvalent, pour un canapé standard'],
  ['50 × 50 cm', 'Canapé profond, assise généreuse'],
  ['60 × 60 cm', 'Tête de lit, grand canapé d’angle, coussin de sol'],
  ['30 × 50 cm', 'Coussin lombaire, en accent devant les carrés'],
]


function strip(value) {
  return value ? value.replace(/^\//, '') : ''
}

function formatRelativeDate(dateStr) {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return ''
  const days = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24))
  if (days < 1) return "Aujourd'hui"
  if (days === 1) return 'Il y a 1 jour'
  if (days < 7) return `Il y a ${days} jours`
  if (days < 14) return 'Il y a 1 semaine'
  if (days < 30) return `Il y a ${Math.floor(days / 7)} semaines`
  if (days < 60) return 'Il y a 1 mois'
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

function StarRow({ note, className = '' }) {
  const value = Math.max(0, Math.min(5, Number(note) || 0))
  return (
    <div className={`flex text-on-surface ${className}`} aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className="material-symbols-outlined text-[15px]"
          style={{ fontVariationSettings: n <= value ? '"FILL" 1' : '"FILL" 0' }}
        >
          star
        </span>
      ))}
    </div>
  )
}

function getImagesForColor(colorImagesMap, colorName) {
  if (!colorName) return null
  if (colorImagesMap[colorName]) return colorImagesMap[colorName]
  const lower = colorName.toLowerCase()
  for (const [key, val] of Object.entries(colorImagesMap)) {
    if (key.toLowerCase() === lower) return val
  }
  return null
}

/** Colours offered, from "Couleur - Dimension" variants or the colours field. */
function extractColors(variants, colorsStr) {
  const map = new Map()
  for (const v of variants || []) {
    const { color, size } = splitVariantLabel(v.label)
    // Labels without a dimension part are dimension-only variants, not colours.
    if (color && size && v.colorSwatch && !map.has(color)) map.set(color, v.colorSwatch)
  }
  if (map.size === 0 && colorsStr) {
    colorsStr.split(',').forEach((c, i) => {
      const name = c.trim()
      if (name && !map.has(name)) {
        map.set(name, name.startsWith('#') ? name : `hsl(${(i * 47) % 360} 22% 52%)`)
      }
    })
  }
  return [...map.entries()].map(([name, swatch]) => ({ name, swatch }))
}

function normalizeSize(value) {
  return String(value || '').toLowerCase().replace(/\s|cm/g, '').replace('×', 'x')
}

function parseDimensions(sizesStr, product) {
  const fromSizes = (sizesStr || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (fromSizes.length > 0) return fromSizes
  if (product?.dimensionLength && product?.dimensionWidth) {
    return [`${product.dimensionLength}x${product.dimensionWidth}`]
  }
  return []
}

function findVariant(variants, colorName, size) {
  if (!variants?.length) return null
  const wantSize = normalizeSize(size)
  return (
    variants.find((v) => {
      const p = splitVariantLabel(v.label)
      return (!colorName || p.color === colorName) && normalizeSize(p.size) === wantSize
    }) || null
  )
}

function SpecRow({ label, value }) {
  if (value == null || value === '') return null
  return (
    <div className="grid grid-cols-[140px_1fr] gap-4 py-2.5 border-b border-outline-variant/50 last:border-b-0">
      <dt className="text-[13px] text-on-surface-variant">{label}</dt>
      <dd className="text-[13px] text-on-surface">{value}</dd>
    </div>
  )
}

export default function ProductDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { addToCart } = useCart()

  const { page: pdp } = usePageContent('produit')
  const wishlist = useWishlist()
  const reassurance = (pdp.reassurance || []).filter((r) => String(r?.text || '').trim())
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedColorIdx, setSelectedColorIdx] = useState(0)
  const [selectedSize, setSelectedSize] = useState(null)
  const [activeImageIdx, setActiveImageIdx] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [similarProducts, setSimilarProducts] = useState([])
  const [reviews, setReviews] = useState([])
  const [showGuide, setShowGuide] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    setSelectedColorIdx(0)
    setSelectedSize(null)
    setActiveImageIdx(0)
    setQuantity(1)
    setReviews([])
    axios
      .get(`${API}/public/products/${slug}`)
      .then((res) => setProduct(res.data))
      .catch(() => setError('Ce coussin est introuvable.'))
      .finally(() => setLoading(false))
  }, [slug])

  useEffect(() => {
    if (product?.nom) document.title = `${product.nom} — Maloo`
  }, [product?.nom])

  useEffect(() => {
    if (!product?.id) return
    axios
      .get(`${API}/public/reviews/product/${product.id}`)
      .then((res) => setReviews(Array.isArray(res.data) ? res.data : []))
      .catch(() => setReviews([]))
  }, [product?.id])

  useEffect(() => {
    if (!product) return
    const catId = product.parentCategoryId || product.categoryId
    if (!catId) return
    axios
      .get(`${API}/public/products/parent-category/${catId}`)
      .then((res) => setSimilarProducts((res.data || []).filter((p) => p.id !== product.id).slice(0, 4)))
      .catch(() => {})
  }, [product])

  const colors = useMemo(() => (product ? extractColors(product.variants, product.colors) : []), [product])
  const dimensions = useMemo(() => (product ? parseDimensions(product.sizes, product) : []), [product])
  const colorImagesMap = useMemo(() => (product ? parseColorImages(product) : {}), [product])
  const selectedColor = colors[selectedColorIdx] || null

  const images = useMemo(() => {
    const clean = (arr) => arr.filter(Boolean)
    if (selectedColor) {
      const imgs = getImagesForColor(colorImagesMap, selectedColor.name)
      if (Array.isArray(imgs) && clean(imgs).length > 0) return clean(imgs)
    }
    for (const arr of Object.values(colorImagesMap)) {
      if (Array.isArray(arr) && clean(arr).length > 0) return clean(arr)
    }
    return product?.imageUrl ? [product.imageUrl] : []
  }, [selectedColor, colorImagesMap, product])

  useEffect(() => {
    setActiveImageIdx(0)
  }, [selectedColorIdx])

  // Pre-select the first size in stock so the price shown is a real one.
  useEffect(() => {
    if (!product || !dimensions.length) return
    const firstAvailable =
      dimensions.find((d) => {
        const v = findVariant(product.variants, selectedColor?.name, d)
        return !v || v.stock > 0
      }) || dimensions[0]
    setSelectedSize((current) => (current && dimensions.includes(current) ? current : firstAvailable))
  }, [product, dimensions, selectedColor])

  const promo = isRealPromo(product)
  const selectedVariant = product ? findVariant(product.variants, selectedColor?.name, selectedSize) : null
  // A size-specific price wins over the base price; a product-level promo keeps its discount on every size.
  const basePrice = hasValidPrice(selectedVariant?.price) ? Number(selectedVariant.price) : Number(product?.salePrice || 0)
  const discount = promo ? Number(product.salePrice) - Number(product.promoPrice) : 0
  const unitPrice = Math.max(0, basePrice - discount)
  const promoPct = promo ? Math.round((discount / Number(product.salePrice)) * 100) : 0

  const variantStock = selectedVariant ? Number(selectedVariant.stock) : null
  const inStock =
    variantStock != null ? variantStock > 0 : product?.stockStatus !== 'Rupture' && Number(product?.stock ?? 1) > 0
  const lowStock = inStock && variantStock != null && variantStock <= 3

  const canAdd = (!colors.length || selectedColor) && (!dimensions.length || selectedSize) && inStock && unitPrice > 0

  const reviewStats = useMemo(() => {
    if (!reviews.length) return null
    const total = reviews.length
    const average = reviews.reduce((acc, r) => acc + (Number(r.note) || 0), 0) / total
    const distribution = [5, 4, 3, 2, 1].map((star) => [
      star,
      Math.round((reviews.filter((r) => Number(r.note) === star).length / total) * 100),
    ])
    return { total, average, distribution }
  }, [reviews])

  const categoryPath = product?.parentCategorySlug
    ? `/produits/${strip(product.parentCategorySlug)}`
    : product?.categorySlug
      ? `/produits/${strip(product.categorySlug)}`
      : '/produits'

  const collectionLabel =
    product?.collections?.split(',')[0]?.trim() || product?.parentCategoryNom || product?.categoryNom || ''

  const keyFacts = [
    product?.matiere && { label: 'Matière', value: product.matiere },
    product?.garnissage && { label: 'Garnissage', value: product.garnissage },
    product?.dehoussable != null && { label: 'Housse', value: product.dehoussable ? 'Déhoussable' : 'Fixe' },
  ].filter(Boolean)

  const handleAddToCart = () => {
    if (!product || !canAdd) return false
    addToCart(
      product,
      selectedColor?.name || 'Standard',
      selectedSize ? formatDimension(selectedSize) : 'Standard',
      unitPrice,
      images[activeImageIdx] || product.imageUrl || '',
      quantity,
    )
    notifyCart(product, {
      image: images[activeImageIdx] || product.imageUrl || '',
      detail: [
        selectedColor?.name && selectedColor.name !== 'Standard' ? selectedColor.name : null,
        selectedSize ? formatDimension(selectedSize) : null,
        quantity > 1 ? `× ${quantity}` : null,
      ].filter(Boolean).join(' · '),
    })
    return true
  }

  if (loading) {
    return (
      <main className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin py-24 min-h-[50vh] flex items-center justify-center">
        <span className="maloo-eyebrow">Chargement…</span>
      </main>
    )
  }

  if (error || !product) {
    return (
      <main className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin py-32 flex flex-col items-center gap-6 text-center">
        <p className="maloo-display text-[36px]">{error || 'Ce coussin est introuvable.'}</p>
        <Link to="/produits" className="maloo-link">
          Retour à la boutique
        </Link>
      </main>
    )
  }

  const activeImage = images[activeImageIdx] || images[0]

  return (
    <main className="bg-surface text-on-surface">
      <div className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin pt-8 pb-24">
        {/* Breadcrumb */}
        <nav aria-label="Fil d'Ariane" className="flex items-center gap-2 text-[10.5px] uppercase tracking-[0.2em] mb-10 flex-wrap text-on-surface-variant">
          <Link className="hover:text-on-surface" to="/">Accueil</Link>
          <span>/</span>
          <Link className="hover:text-on-surface" to="/produits">Boutique</Link>
          {product.categoryNom && (
            <>
              <span>/</span>
              <Link className="hover:text-on-surface" to={categoryPath}>{product.categoryNom}</Link>
            </>
          )}
          <span>/</span>
          <span className="text-on-surface">{product.nom}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          {/* ── Gallery ── */}
          <div className="lg:col-span-7 flex gap-4 lg:sticky lg:top-32">
            {images.length > 1 && (
              <div className="hidden md:flex flex-col gap-3 w-[76px] shrink-0">
                {images.map((src, i) => (
                  <button
                    key={src + i}
                    type="button"
                    onClick={() => setActiveImageIdx(i)}
                    aria-label={`Image ${i + 1}`}
                    className={`aspect-[4/5] overflow-hidden bg-surface-container transition-opacity ${
                      activeImageIdx === i ? 'active-thumb' : 'opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={src} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <div className="relative flex-1 bg-surface-container overflow-hidden group">
              <div className="aspect-[4/5] w-full">
                {activeImage ? (
                  <img
                    key={activeImage}
                    src={activeImage}
                    alt={product.nom}
                    className="w-full h-full object-cover hero-fade"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="material-symbols-outlined text-5xl text-outline">weekend</span>
                  </div>
                )}
              </div>
              {(product.badgeNouveau || promo) && (
                <span className="absolute top-4 left-4 bg-surface/95 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em]">
                  {product.badgeNouveau ? 'Nouveau' : `−${promoPct} %`}
                </span>
              )}
              {images.length > 1 && (
                <div className="absolute bottom-4 right-4 flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                  {[
                    ['chevron_left', -1, 'Image précédente'],
                    ['chevron_right', 1, 'Image suivante'],
                  ].map(([icon, dir, label]) => (
                    <button
                      key={icon}
                      type="button"
                      aria-label={label}
                      onClick={() => setActiveImageIdx((i) => (i + dir + images.length) % images.length)}
                      className="w-10 h-10 bg-surface/95 flex items-center justify-center hover:bg-surface"
                    >
                      <span className="material-symbols-outlined">{icon}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── Product information ── */}
          <div className="lg:col-span-5 flex flex-col">
            {collectionLabel && <span className="maloo-eyebrow mb-4">{collectionLabel}</span>}
            <h1 className="maloo-display text-[40px] leading-[1.05] lg:text-[48px]">{product.nom}</h1>

            {reviewStats && (
              <a href="#avis" className="mt-3 flex items-center gap-2 text-[12px] text-on-surface-variant hover:text-on-surface">
                <StarRow note={Math.round(reviewStats.average)} />
                {reviewStats.average.toFixed(1).replace('.', ',')} · {reviewStats.total} avis
              </a>
            )}

            <div className="mt-6 flex items-baseline gap-3 flex-wrap">
              <span className="font-headline text-[30px] font-normal text-on-surface">{formatPrice(unitPrice) || 'Prix sur demande'}</span>
              {promo && (
                <>
                  <span className="text-[15px] text-on-surface-variant line-through">{formatPrice(basePrice)}</span>
                  <span className="text-[10.5px] uppercase tracking-[0.2em] text-secondary">−{promoPct} %</span>
                </>
              )}
            </div>
            <p className="mt-1 text-[12px] text-on-surface-variant">TVA incluse · livraison calculée au panier</p>

            {product.description && (
              <p className="mt-8 font-body-lg text-body-lg text-on-surface-variant">{product.description}</p>
            )}

            {keyFacts.length > 0 && (
              <dl className="mt-8 grid grid-cols-3 border-y border-outline-variant/70">
                {keyFacts.map((f, i) => (
                  <div key={f.label} className={`py-4 ${i > 0 ? 'pl-4 border-l border-outline-variant/70' : 'pr-4'}`}>
                    <dt className="text-[9.5px] uppercase tracking-[0.22em] text-on-surface-variant">{f.label}</dt>
                    <dd className="mt-1.5 text-[13px] leading-snug text-on-surface">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {/* Colour */}
            {colors.length > 0 && (
              <div className="mt-8">
                <p className="text-[11px] uppercase tracking-[0.2em] text-on-surface-variant">
                  Coloris <span className="text-on-surface ml-2 normal-case tracking-normal text-[13px]">{selectedColor?.name}</span>
                </p>
                <div className="mt-4 flex gap-3">
                  {colors.map((c, i) => (
                    <button
                      key={c.name}
                      type="button"
                      title={c.name}
                      aria-label={c.name}
                      aria-pressed={selectedColorIdx === i}
                      onClick={() => setSelectedColorIdx(i)}
                      className={`w-8 h-8 rounded-full border border-outline-variant transition-transform hover:scale-105 ${
                        selectedColorIdx === i ? 'pd-color-swatch-active' : ''
                      }`}
                      style={{ backgroundColor: c.swatch }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Dimensions */}
            {dimensions.length > 0 && (
              <div className="mt-8">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-on-surface-variant">Dimensions</p>
                  <button
                    type="button"
                    onClick={() => setShowGuide((v) => !v)}
                    className="text-[11px] uppercase tracking-[0.16em] text-on-surface underline underline-offset-4 decoration-outline-variant hover:decoration-on-surface"
                  >
                    {showGuide ? 'Fermer le guide' : 'Quelle taille choisir ?'}
                  </button>
                </div>
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {dimensions.map((dim) => {
                    const v = findVariant(product.variants, selectedColor?.name, dim)
                    const available = !v || v.stock > 0
                    const active = selectedSize === dim
                    const price = hasValidPrice(v?.price) ? Number(v.price) - discount : null
                    return (
                      <button
                        key={dim}
                        type="button"
                        disabled={!available}
                        onClick={() => available && setSelectedSize(dim)}
                        aria-pressed={active}
                        className={`h-14 px-3 flex flex-col items-center justify-center border transition-colors ${
                          !available
                            ? 'border-outline-variant/50 text-outline cursor-not-allowed line-through'
                            : active
                              ? 'border-on-surface bg-on-surface text-surface'
                              : 'border-outline-variant text-on-surface hover:border-on-surface'
                        }`}
                      >
                        <span className="text-[13px]">{formatDimension(dim)}</span>
                        {price != null && dimensions.length > 1 && (
                          <span className={`text-[11px] ${active ? 'text-surface/70' : 'text-on-surface-variant'}`}>
                            {formatPrice(price)}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
                {showGuide && (
                  <div className="mt-4 bg-surface-container-low border border-outline-variant/60 p-5 maloo-rise">
                    <p className="font-headline text-[20px] mb-3">Guide des dimensions</p>
                    <dl>
                      {DIMENSION_GUIDE.map(([size, use]) => (
                        <div key={size} className="grid grid-cols-[100px_1fr] gap-3 py-2 border-b border-outline-variant/50 last:border-b-0 text-[13px]">
                          <dt className="text-on-surface">{size}</dt>
                          <dd className="text-on-surface-variant">{use}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-3 text-[12px] text-on-surface-variant">
                      Astuce : associez deux carrés et un lombaire pour un canapé trois places.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Stock */}
            <p className={`mt-8 flex items-center gap-2 text-[13px] ${inStock ? 'text-on-surface' : 'text-error'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${inStock ? (lowStock ? 'bg-secondary' : 'bg-tertiary') : 'bg-error'}`} />
              {!inStock
                ? 'Épuisé dans cette dimension'
                : lowStock
                  ? `Plus que ${variantStock} pièce${variantStock > 1 ? 's' : ''} — expédié sous 24 à 48 h`
                  : 'En stock — expédié sous 24 à 48 h'}
            </p>

            {/* Add to cart */}
            <div className="mt-5 flex gap-3">
              <div className="h-[52px] w-[120px] border border-outline-variant flex items-center justify-between px-3 shrink-0">
                <button
                  type="button"
                  aria-label="Diminuer la quantité"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-1 text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px]">remove</span>
                </button>
                <span className="text-[14px]" aria-live="polite">{quantity}</span>
                <button
                  type="button"
                  aria-label="Augmenter la quantité"
                  onClick={() => setQuantity((q) => (variantStock != null ? Math.min(variantStock, q + 1) : q + 1))}
                  className="p-1 text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span>
                </button>
              </div>
              <button type="button" disabled={!canAdd} onClick={handleAddToCart} className="maloo-btn flex-1">
                Ajouter au panier
              </button>
              <button
                type="button"
                onClick={() => {
                  const added = wishlist.toggle(product)
                  notifyFavorite(product, added, { image: images[activeImageIdx] || product.imageUrl || '' })
                }}
                className={`w-[58px] h-[58px] shrink-0 inline-flex items-center justify-center border transition-colors ${
                  wishlist.has(product.id)
                    ? 'border-on-surface text-secondary'
                    : 'border-outline-variant text-on-surface hover:border-on-surface'
                }`}
                aria-pressed={wishlist.has(product.id)}
                aria-label={wishlist.has(product.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                title={wishlist.has(product.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              >
                <span
                  className="material-symbols-outlined"
                  style={{
                    fontSize: 22,
                    fontVariationSettings: `'FILL' ${wishlist.has(product.id) ? 1 : 0}, 'wght' 300, 'GRAD' 0, 'opsz' 24`,
                  }}
                >
                  favorite
                </span>
              </button>
            </div>
            <button
              type="button"
              disabled={!canAdd}
              onClick={() => {
                if (handleAddToCart()) navigate('/panier')
              }}
              className="maloo-btn-outline mt-3 w-full disabled:opacity-45 disabled:pointer-events-none"
            >
              Acheter maintenant
            </button>

            {reassurance.length > 0 && (
              <ul className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px] text-on-surface-variant">
                {reassurance.map((item, i) => (
                  <li key={`${item.text}-${i}`} className="flex items-center gap-2">
                    {item.icon && <span className="material-symbols-outlined text-[18px] text-secondary">{item.icon}</span>}
                    {item.text}
                  </li>
                ))}
              </ul>
            )}

            {/* Details */}
            <div className="mt-10">
              <details className="maloo-accordion" open>
                <summary>
                  Composition &amp; confection
                  <span className="material-symbols-outlined">add</span>
                </summary>
                <dl className="maloo-accordion__body">
                  <SpecRow label="Housse" value={product.matiere} />
                  <SpecRow label="Garnissage" value={product.garnissage} />
                  <SpecRow label="Forme" value={product.forme} />
                  <SpecRow
                    label="Dimensions"
                    value={dimensions.length ? dimensions.map(formatDimension).join(' · ') : null}
                  />
                  <SpecRow label="Fermeture" value={product.fermeture} />
                  <SpecRow
                    label="Déhoussable"
                    value={product.dehoussable == null ? null : product.dehoussable ? 'Oui, housse amovible' : 'Non'}
                  />
                  <SpecRow label="Usage" value={product.utilisation} />
                  <SpecRow label="Poids" value={product.weight > 0 ? `${product.weight} kg` : null} />
                  <SpecRow label="Référence" value={selectedVariant?.sku || product.sku} />
                </dl>
              </details>
              {(product.entretien || pdp.careText) && (
              <details className="maloo-accordion">
                <summary>
                  Entretien
                  <span className="material-symbols-outlined">add</span>
                </summary>
                <div className="maloo-accordion__body text-[14px] leading-relaxed text-on-surface-variant space-y-3">
                  {product.entretien && <p>{product.entretien}</p>}
                  {pdp.careText && <p>{pdp.careText}</p>}
                </div>
              </details>
              )}
              {(pdp.shippingText || pdp.returnsText) && (
              <details className="maloo-accordion">
                <summary>
                  Livraison &amp; retours
                  <span className="material-symbols-outlined">add</span>
                </summary>
                <div className="maloo-accordion__body text-[14px] leading-relaxed text-on-surface-variant space-y-3">
                  {pdp.shippingText && <p>{pdp.shippingText}</p>}
                  {pdp.returnsText && <p>{pdp.returnsText}</p>}
                </div>
              </details>
              )}
            </div>
          </div>
        </div>

        {/* ── Reviews ── */}
        {reviewStats && (
          <section className="mt-28 pt-20 border-t border-outline-variant/70" id="avis">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
              <div className="lg:col-span-4">
                <span className="maloo-eyebrow mb-4">Avis clients</span>
                <p className="maloo-display text-[64px] leading-none">{reviewStats.average.toFixed(1).replace('.', ',')}</p>
                <StarRow note={Math.round(reviewStats.average)} className="mt-3" />
                <p className="mt-2 text-[13px] text-on-surface-variant">Basé sur {reviewStats.total} avis</p>
                <div className="mt-6 space-y-2 max-w-xs">
                  {reviewStats.distribution.map(([star, pct]) => (
                    <div key={star} className="flex items-center gap-3 text-[12px] text-on-surface-variant">
                      <span className="w-3">{star}</span>
                      <div className="flex-1 h-px bg-outline-variant relative">
                        <div className="absolute inset-y-[-0.5px] left-0 bg-on-surface" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right">{pct}%</span>
                    </div>
                  ))}
                </div>
                <Link to="/profil" className="maloo-link mt-8">
                  Donner mon avis
                </Link>
              </div>
              <div className="lg:col-span-8 divide-y divide-outline-variant/70">
                {reviews.map((review) => (
                  <article key={review.id} className="py-8 first:pt-0">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <p className="font-headline text-[20px]">{review.clientName || 'Client'}</p>
                        <StarRow note={review.note} className="mt-1" />
                      </div>
                      <span className="text-[12px] text-on-surface-variant">{formatRelativeDate(review.createdAt)}</span>
                    </div>
                    {review.commentaire && (
                      <p className="mt-4 font-body-md text-body-md text-on-surface-variant">{review.commentaire}</p>
                    )}
                    {review.reponse && (
                      <p className="mt-4 pl-4 border-l border-secondary text-[14px] text-on-surface">
                        <span className="block text-[10px] uppercase tracking-[0.22em] text-secondary mb-1">Réponse de Maloo</span>
                        {review.reponse}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Related ── */}
        {similarProducts.length > 0 && (
          <section className="mt-28 pt-20 border-t border-outline-variant/70">
            <div className="flex items-end justify-between gap-6 mb-12">
              <div>
                {pdp.relatedEyebrow && <span className="maloo-eyebrow mb-4">{pdp.relatedEyebrow}</span>}
                {pdp.relatedTitle && (
                  <h2 className="maloo-display text-headline-lg-mobile lg:text-headline-lg">{pdp.relatedTitle}</h2>
                )}
              </div>
              <Link to={categoryPath} className="maloo-link">
                Voir tout
                <span className="material-symbols-outlined">arrow_forward</span>
              </Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-14 lg:gap-x-8">
              {similarProducts.map((item) => (
                <ProductTile key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
