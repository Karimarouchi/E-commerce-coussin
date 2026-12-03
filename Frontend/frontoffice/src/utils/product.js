/** Shared product helpers for the shop (prices, images, cushion variants). */

export function hasValidPrice(value) {
  return Number.isFinite(Number(value)) && Number(value) > 0
}

export function formatPrice(value) {
  if (!hasValidPrice(value)) return null
  return `${Number(value).toLocaleString('fr-TN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} DT`
}

export function isRealPromo(p) {
  const sale = Number(p?.salePrice)
  const promo = Number(p?.promoPrice)
  return Boolean(p?.promoActive && hasValidPrice(promo) && hasValidPrice(sale) && promo < sale)
}

/** Distinct valid variant prices, ascending. */
export function variantPrices(p) {
  const prices = (p?.variants || []).map((v) => Number(v.price)).filter(hasValidPrice)
  return [...new Set(prices)].sort((a, b) => a - b)
}

/** Lowest price a customer can pay for this product. */
export function productPrice(p) {
  if (isRealPromo(p)) return Number(p.promoPrice)
  const prices = variantPrices(p)
  const sale = Number(p?.salePrice)
  if (prices.length) return hasValidPrice(sale) ? Math.min(sale, prices[0]) : prices[0]
  return hasValidPrice(sale) ? sale : null
}

/** True when sizes are priced differently, so the card should say "Dès …". */
export function hasPriceRange(p) {
  return !isRealPromo(p) && variantPrices(p).length > 1
}

export function parseColorImages(p) {
  const raw = p?.colorImages
  if (!raw) return {}
  try {
    const ci = typeof raw === 'string' ? JSON.parse(raw) : raw
    return ci && typeof ci === 'object' ? ci : {}
  } catch {
    return {}
  }
}

/** Primary image for this product only. */
export function getProductImage(p) {
  const main = typeof p?.imageUrl === 'string' ? p.imageUrl.trim() : ''
  if (main) return main
  for (const arr of Object.values(parseColorImages(p))) {
    if (!Array.isArray(arr)) continue
    const url = arr.find((u) => typeof u === 'string' && u.trim())
    if (url) return url.trim()
  }
  return null
}

/** Optional second image for hover. */
export function getProductHoverImage(p, mainImage) {
  for (const arr of Object.values(parseColorImages(p))) {
    if (!Array.isArray(arr)) continue
    for (const u of arr) {
      if (typeof u === 'string' && u.trim() && u.trim() !== mainImage) return u.trim()
    }
  }
  return null
}

export function colorSwatches(p) {
  const fromVariants = (p?.variants || []).map((v) => v.colorSwatch).filter(Boolean)
  if (fromVariants.length) return [...new Set(fromVariants)].slice(0, 5)
  return String(p?.colors || '')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => /^#?[0-9A-Fa-f]{6}$/.test(c))
    .map((c) => (c.startsWith('#') ? c : `#${c}`))
    .slice(0, 5)
}

/** "45x45" → "45 × 45 cm"; anything else is returned as typed. */
export function formatDimension(value) {
  const raw = String(value || '').trim()
  const m = raw.match(/^(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(cm)?$/i)
  if (!m) return raw
  return `${m[1]} × ${m[2]} cm`
}

/** Splits a variant label "Couleur - 45x45" into its two parts. */
export function splitVariantLabel(label) {
  const parts = String(label || '').split(' - ')
  return { color: parts[0]?.trim() || '', size: parts.slice(1).join(' - ').trim() }
}

export function productSubtitle(p) {
  return p?.matiere || p?.categoryNom || ''
}

export function badgeFor(p) {
  if (p?.badgeNouveau) return 'Nouveau'
  if (isRealPromo(p)) return `−${Math.round(((p.salePrice - p.promoPrice) / p.salePrice) * 100)} %`
  if (p?.badgeExclusif) return 'Édition limitée'
  if (p?.badgeBestSeller) return 'Best-seller'
  return null
}
