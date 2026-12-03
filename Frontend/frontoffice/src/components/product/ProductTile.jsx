import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { notifyCart, notifyFavorite } from '../ui/Toasts'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'
import {
  formatDimension,
  formatPrice,
  getProductHoverImage,
  getProductImage,
  hasPriceRange,
  hasValidPrice,
  isRealPromo,
  productPrice,
  productSubtitle,
  splitVariantLabel,
} from '../../utils/product'

/**
 * Options d'ajout rapide : une par variante (« Couleur - 45x45 »), au prix de la fiche
 * produit (prix de la taille, moins la remise du produit s'il est en promo).
 */
function quickOptions(product) {
  const discount = isRealPromo(product) ? Number(product.salePrice) - Number(product.promoPrice) : 0
  const base = Number(product.salePrice) || 0
  const variants = (product.variants || []).filter(Boolean)
  if (!variants.length) {
    const price = productPrice(product)
    const inStock = product.stockStatus !== 'Rupture' && Number(product.stock ?? 1) > 0
    return [{ key: 'standard', label: 'Standard', color: 'Standard', size: 'Standard', price, inStock }]
  }
  const parts = variants.map((v) => ({ v, ...splitVariantLabel(v.label) }))
  const manyColors = new Set(parts.map((p) => p.color).filter(Boolean)).size > 1
  return parts.map(({ v, color, size }, i) => {
    const sizeLabel = size ? formatDimension(size) : ''
    const variantBase = hasValidPrice(v.price) ? Number(v.price) : base
    return {
      key: `${v.label || i}`,
      label: manyColors && sizeLabel ? `${color} · ${sizeLabel}` : sizeLabel || color || v.label || 'Standard',
      color: size ? color || 'Standard' : 'Standard',
      size: sizeLabel || (size ? size : color) || 'Standard',
      price: Math.max(0, variantBase - discount),
      inStock: v.stock == null || Number(v.stock) > 0,
    }
  })
}

function HeartIcon({ filled }) {
  return (
    <span
      className="material-symbols-outlined"
      style={{ fontSize: 20, fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 300, 'GRAD' 0, 'opsz' 24` }}
      aria-hidden="true"
    >
      favorite
    </span>
  )
}

const actionClass =
  'w-10 h-10 inline-flex items-center justify-center bg-surface/95 text-on-surface shadow-[0_6px_18px_-10px_rgba(20,20,20,0.45)] hover:bg-primary hover:text-[#F7F3EC] transition-colors disabled:opacity-40 disabled:pointer-events-none'

/**
 * Editorial product card: generous image, centred name, quiet details.
 * Au survol : favori (cœur) et ajout rapide au panier (+, choix de la taille si besoin).
 */
export default function ProductTile({ product, align = 'center' }) {
  const { addToCart } = useCart()
  const { has, toggle } = useWishlist()
  const [quickOpen, setQuickOpen] = useState(false)

  const main = getProductImage(product)
  const hover = main ? getProductHoverImage(product, main) : null
  const price = productPrice(product)
  const priceLabel = formatPrice(price)
  const promo = isRealPromo(product)
  const outOfStock = product.stockStatus === 'Rupture' || Number(product.stock) <= 0
  const subtitle = productSubtitle(product)
  const centered = align === 'center'
  const href = `/produit/${product.slug}`
  const favorite = has(product.id)

  const add = (option) => {
    if (!option?.inStock) return
    if (!hasValidPrice(option.price)) {
      toast.info('Prix sur demande — contactez-nous pour commander.')
      return
    }
    addToCart(product, option.color, option.size, option.price, main || '', 1)
    notifyCart(product, {
      image: main,
      detail: [option.label !== 'Standard' ? option.label : null, formatPrice(option.price)].filter(Boolean).join(' · '),
    })
    setQuickOpen(false)
  }

  const onQuickAdd = () => {
    const options = quickOptions(product)
    const available = options.filter((o) => o.inStock)
    if (options.length === 1) add(options[0])
    else if (available.length) setQuickOpen((v) => !v)
  }

  const onFavorite = () => {
    const added = toggle(product)
    notifyFavorite(product, added, { image: main })
  }

  const options = quickOpen ? quickOptions(product) : []

  return (
    <div className="product-card group" onMouseLeave={() => setQuickOpen(false)}>
      <div className="relative">
        <Link to={href} className="product-card__media block" aria-label={product.nom}>
          {main ? (
            <img
              src={main}
              alt={product.nom || 'Coussin'}
              loading="lazy"
              className={`product-card__img-main absolute inset-0 ${
                hover ? 'group-hover:opacity-0 transition-opacity duration-700' : ''
              }`}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl">weekend</span>
            </div>
          )}
          {hover && (
            <img
              src={hover}
              alt=""
              loading="lazy"
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700"
            />
          )}
          {outOfStock && (
            <span className="absolute top-3 left-3 z-[1] bg-surface/95 px-2.5 py-1 font-label text-[9px] uppercase tracking-[0.28em] text-on-surface">
              Épuisé
            </span>
          )}
        </Link>

        {/* Favori + ajout rapide — visibles au survol (toujours visibles sur écran tactile) */}
        <div
          className={`absolute top-3 right-3 z-[2] flex flex-col gap-2 transition-all duration-300 ${
            favorite || quickOpen ? 'opacity-100' : 'opacity-100 md:opacity-0 md:translate-x-1 md:group-hover:opacity-100 md:group-hover:translate-x-0 md:focus-within:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={onFavorite}
            className={`${actionClass} ${favorite ? '!text-secondary hover:!text-[#F7F3EC]' : ''}`}
            aria-pressed={favorite}
            aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            title={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          >
            <HeartIcon filled={favorite} />
          </button>
          <button
            type="button"
            onClick={onQuickAdd}
            disabled={outOfStock}
            className={`${actionClass} ${quickOpen ? '!bg-primary !text-[#F7F3EC]' : ''}`}
            aria-expanded={quickOpen}
            aria-label="Ajouter au panier"
            title={outOfStock ? 'Épuisé' : 'Ajouter au panier'}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 22 }} aria-hidden="true">
              {quickOpen ? 'close' : 'add'}
            </span>
          </button>
        </div>

        {/* Choix de la taille */}
        {quickOpen && options.length > 1 && (
          <div className="absolute inset-x-3 bottom-3 z-[2] bg-surface/95 backdrop-blur-md p-4 shadow-[0_16px_40px_-22px_rgba(20,20,20,0.5)] maloo-menu-in">
            <p className="font-label text-[10px] uppercase tracking-[0.3em] text-on-surface-variant mb-3">Ajout rapide</p>
            <div className="flex flex-wrap gap-2">
              {options.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => add(o)}
                  disabled={!o.inStock}
                  className="flex-1 min-w-[120px] px-3 py-2.5 border border-outline-variant text-left hover:border-on-surface hover:bg-on-surface hover:text-[#F7F3EC] transition-colors disabled:opacity-40 disabled:line-through disabled:pointer-events-none"
                >
                  <span className="block text-[13px] leading-tight">{o.label}</span>
                  <span className="block text-[12px] tracking-[0.06em] opacity-70 mt-0.5">
                    {o.inStock ? formatPrice(o.price) || 'Prix sur demande' : 'Épuisé'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <Link to={href} className={`product-card__content ${centered ? 'items-center text-center' : ''}`}>
        <h3 className="font-headline text-[17px] leading-[1.3] tracking-[0.02em] text-on-surface line-clamp-2">{product.nom}</h3>
        {subtitle && (
          <p className="mt-3 font-label text-[10px] uppercase tracking-[0.34em] text-on-surface-variant line-clamp-1">{subtitle}</p>
        )}
        <div className={`mt-2.5 flex items-baseline gap-2 ${centered ? 'justify-center' : ''}`}>
          {priceLabel ? (
            <>
              <span className="text-[14px] tracking-[0.08em] text-on-surface">
                {hasPriceRange(product) ? `Dès ${priceLabel}` : priceLabel}
              </span>
              {promo && (
                <span className="text-[12px] tracking-[0.08em] text-on-surface-variant/70 line-through">
                  {formatPrice(Number(product.salePrice))}
                </span>
              )}
            </>
          ) : (
            <span className="text-[12px] text-on-surface-variant">Prix sur demande</span>
          )}
        </div>
      </Link>
    </div>
  )
}
