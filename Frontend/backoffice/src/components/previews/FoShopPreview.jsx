import { useEffect, useState } from 'react'
import { appearanceApi } from '../../api/appearanceApi'
import { homeContentApi } from '../../api/homeContentApi'
import { bannerApi } from '../../api/bannerApi'
import { categoryApi } from '../../api/categoryApi'

export const FO_PREVIEW_DEFAULTS = {
  brandName: '',
  slogan: '',
  logo: '',
  logoScale: 100,
  logoAlign: 'left',
  primaryColor: '#5E1C08',
  secondaryColor: '#9E4228',
  buttonColor: '#7C321C',
  buttonTextColor: '#FFFFFF',
  badgeColor: '#9E4228',
  fontHeadline: 'EB Garamond',
  fontBody: 'Manrope',
  fontButton: 'Manrope',
  fontBadge: 'Manrope',
}

export function themeFromAppearance(fo = {}) {
  return {
    ...FO_PREVIEW_DEFAULTS,
    brandName: fo.brandName || '',
    slogan: fo.slogan || '',
    logo: fo.logoNavbar || fo.logoMain || '',
    logoScale: Number(fo.logoScale) > 0 ? Number(fo.logoScale) : 100,
    logoAlign: fo.logoAlign || 'left',
    primaryColor: fo.primaryColor || FO_PREVIEW_DEFAULTS.primaryColor,
    secondaryColor: fo.secondaryColor || FO_PREVIEW_DEFAULTS.secondaryColor,
    buttonColor: fo.buttonColor || FO_PREVIEW_DEFAULTS.buttonColor,
    buttonTextColor: fo.buttonTextColor || FO_PREVIEW_DEFAULTS.buttonTextColor,
    badgeColor: fo.badgeColor || fo.secondaryColor || FO_PREVIEW_DEFAULTS.badgeColor,
    fontHeadline: fo.fontPrimary || FO_PREVIEW_DEFAULTS.fontHeadline,
    fontBody: fo.fontSecondary || FO_PREVIEW_DEFAULTS.fontBody,
    fontButton: fo.fontButton || fo.fontSecondary || FO_PREVIEW_DEFAULTS.fontButton,
    fontBadge: fo.fontBadge || fo.fontSecondary || FO_PREVIEW_DEFAULTS.fontBadge,
  }
}

/* ── Shared live data (same sources as the shop) ───────────── */
const requestCache = {}

function cached(key, loader) {
  if (!requestCache[key]) requestCache[key] = Promise.resolve().then(loader).catch(() => null)
  return requestCache[key]
}

export function invalidateFoPreviewCache() {
  Object.keys(requestCache).forEach((k) => delete requestCache[k])
}

function text(value) {
  return String(value ?? '').trim()
}

function isLive(banner) {
  const today = new Date().toISOString().slice(0, 10)
  if (banner.dateDebut && String(banner.dateDebut) > today) return false
  if (banner.dateFin && String(banner.dateFin) < today) return false
  return true
}

function pickHeroBanner(banners) {
  const list = Array.isArray(banners) ? banners : banners?.data || []
  return (
    list
      .filter((b) => b && b.position === 'HOMEPAGE_HERO' && b.actif !== false && isLive(b))
      .filter((b) => text(b.titre) || text(b.imageUrl))
      .sort((a, b) => (a.priorite ?? 99) - (b.priorite ?? 99))[0] || null
  )
}

function mapPreviewCategories(cats) {
  const list = Array.isArray(cats) ? cats : cats?.data || []
  return list
    .filter((c) => c && c.parentId == null && text(c.nom) && (c.statut ? c.statut === 'actif' : true))
    .sort((a, b) => {
      const va = a.vedette ? 1 : 0
      const vb = b.vedette ? 1 : 0
      if (vb !== va) return vb - va
      return (a.menuPosition ?? a.displayOrder ?? 99) - (b.menuPosition ?? b.displayOrder ?? 99)
    })
    .map((c) => ({
      id: c.id,
      name: c.nom,
      slug: String(c.slug || '').replace(/^\//, ''),
      description: text(c.description),
      imageUrl: c.imageUrl || null,
      vedette: Boolean(c.vedette),
    }))
}

const EMPTY_DATA = {
  theme: FO_PREVIEW_DEFAULTS,
  content: null,
  heroBanner: null,
  categories: [],
  featuredProducts: [],
  loaded: false,
}

export function useFoPreviewData() {
  const [data, setData] = useState(EMPTY_DATA)

  useEffect(() => {
    let alive = true
    Promise.all([
      cached('appearance', () => appearanceApi.get('frontoffice')),
      cached('home-content', () => homeContentApi.get()),
      cached('banners', () => bannerApi.getAll()),
      cached('categories', () => categoryApi.getAll()),
    ]).then(([fo, content, banners, cats]) => {
      if (!alive) return
      setData({
        theme: themeFromAppearance(fo || {}),
        content: content || null,
        heroBanner: pickHeroBanner(banners),
        categories: mapPreviewCategories(cats),
        featuredProducts: Array.isArray(content?.featuredProducts) ? content.featuredProducts : [],
        loaded: true,
      })
    })
    return () => {
      alive = false
    }
  }, [])

  return data
}

export function useFoPreviewTheme() {
  return useFoPreviewData().theme
}

/* ── Price helpers — same rules as the shop ────────────────── */
function isValidPrice(value) {
  return Number.isFinite(Number(value)) && Number(value) > 0
}

export function previewPrice(p) {
  const sale = Number(p?.salePrice)
  const promo = Number(p?.promoPrice)
  if (p?.promoActive && isValidPrice(promo) && (!isValidPrice(sale) || promo < sale)) return promo
  if (isValidPrice(sale)) return sale
  if (p?.variants?.length) {
    const prices = p.variants.map((v) => Number(v.price)).filter(isValidPrice)
    if (prices.length) return Math.min(...prices)
  }
  return null
}

export function formatPreviewPrice(value) {
  if (!isValidPrice(value)) return null
  return `${Number(value).toLocaleString('fr-TN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} DT`
}

function previewBadge(p) {
  if (p?.badgeNouveau) return 'Nouveauté'
  if (p?.badgeExclusif) return 'Édition Limitée'
  if (p?.badgeBestSeller) return 'Best-Seller'
  if (p?.badgePromo) return 'Promo'
  return null
}

function previewSwatches(p) {
  const fromVariants = (p?.variants || []).map((v) => v.colorSwatch).filter(Boolean)
  if (fromVariants.length) return [...new Set(fromVariants)].slice(0, 4)
  return String(p?.colors || '')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => /^#?[0-9A-Fa-f]{6}$/.test(c))
    .map((c) => (c.startsWith('#') ? c : `#${c}`))
    .slice(0, 4)
}

/* ── Chrome ────────────────────────────────────────────────── */
function usePreviewFonts(names) {
  const key = names.filter(Boolean).join('|')
  useEffect(() => {
    const unique = [...new Set(key.split('|').filter(Boolean))]
    if (!unique.length) return
    let link = document.getElementById('fo-preview-fonts')
    if (!link) {
      link = document.createElement('link')
      link.id = 'fo-preview-fonts'
      link.rel = 'stylesheet'
      document.head.appendChild(link)
    }
    const families = unique
      .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:ital,wght@0,400;0,500;0,600;0,700`)
      .join('&')
    link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`
  }, [key])
}

function BrowserChrome({ url }) {
  return (
    <div className="bg-[#f1dfd9] px-3 py-2 flex items-center gap-2">
      <div className="flex gap-1">
        <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
        <div className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
        <div className="w-2.5 h-2.5 rounded-full bg-green-400" />
      </div>
      <div className="flex-1 bg-white rounded px-2 py-0.5 text-[9px] text-[#88726d] font-mono truncate">
        {url}
      </div>
    </div>
  )
}

export function FoShopPreview({ theme, url = 'localhost:3001', categories, promoBar, children }) {
  const data = useFoPreviewData()
  const t = { ...FO_PREVIEW_DEFAULTS, ...(theme || data.theme) }
  const navItems = (categories && categories.length ? categories : data.categories).slice(0, 4)
  const promo = text(promoBar ?? data.content?.promoBarText)
  const scale = Math.min(2, Math.max(0.5, Number(t.logoScale) > 0 ? Number(t.logoScale) / 100 : 1))
  const logoHeight = Math.round(18 * scale)
  usePreviewFonts([t.fontHeadline, t.fontBody, t.fontButton, t.fontBadge])

  return (
    <div
      className="rounded-lg overflow-hidden border border-[#dbc1ba] shadow-sm"
      style={{
        background: '#fff8f6',
        color: '#231917',
        fontFamily: `'${t.fontBody}', system-ui, sans-serif`,
      }}
    >
      <BrowserChrome url={url} />
      {promo && (
        <div
          className="text-center py-1 px-2 text-[8px] uppercase tracking-[0.18em] truncate"
          style={{
            backgroundColor: t.buttonColor,
            color: t.buttonTextColor,
            fontFamily: `'${t.fontBadge}', system-ui, sans-serif`,
          }}
        >
          {promo}
        </div>
      )}
      <div className="bg-white/90 px-3 py-2.5 flex items-center justify-between gap-2 border-b border-[#dbc1ba]/50">
        <div className={`flex items-center min-w-0 ${t.logoAlign === 'center' ? 'flex-1 justify-center' : ''}`}>
          {t.logo ? (
            <img
              alt={t.brandName || 'Logo'}
              src={t.logo}
              className="w-auto object-contain max-w-[110px]"
              style={{ height: `${logoHeight}px` }}
            />
          ) : (
            t.brandName && (
              <span
                className="text-[13px] leading-none truncate"
                style={{ color: t.primaryColor, fontFamily: `'${t.fontHeadline}', Georgia, serif` }}
              >
                {t.brandName}
              </span>
            )
          )}
        </div>
        {navItems.length > 0 && (
          <nav className="hidden sm:flex items-center gap-2.5 min-w-0">
            {navItems.map((cat) => (
              <span
                key={cat.id || cat.name}
                className="text-[8px] uppercase tracking-wider truncate max-w-[72px]"
                style={{
                  color: cat.highlight ? t.primaryColor : '#55433e',
                  fontWeight: cat.highlight ? 700 : 500,
                  fontFamily: `'${t.fontButton}', system-ui, sans-serif`,
                }}
              >
                {cat.name}
              </span>
            ))}
          </nav>
        )}
        <div className="flex items-center gap-1.5" style={{ color: '#55433e' }}>
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>search</span>
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>person</span>
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>shopping_bag</span>
        </div>
      </div>
      {children}
    </div>
  )
}

export function FoHeroPreview({
  theme = FO_PREVIEW_DEFAULTS,
  eyebrow,
  title,
  subtitle,
  image,
  cta,
  secondaryCta,
  note,
  badge,
  pill,
}) {
  const t = { ...FO_PREVIEW_DEFAULTS, ...theme }
  const noteTitle = text(note?.title)
  const noteSubtitle = text(note?.subtitle)
  const badgeTitle = text(badge?.title)
  const badgeSubtitle = text(badge?.subtitle)
  const pillTitle = text(pill?.title)
  const pillText = text(pill?.text)

  return (
    <div
      className={`grid grid-cols-1 gap-3 p-3 items-center ${image ? 'sm:grid-cols-2' : ''}`}
      style={{ background: '#fff1ed' }}
    >
      <div className="min-w-0">
        {text(eyebrow) && (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white shadow-sm mb-2 max-w-full">
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: t.secondaryColor }} />
            <span
              className="text-[8px] uppercase tracking-wider truncate"
              style={{ color: t.secondaryColor, fontFamily: `'${t.fontBadge}', system-ui, sans-serif` }}
            >
              {eyebrow}
            </span>
          </div>
        )}
        {text(title) && (
          <p
            className="text-[18px] leading-[1.1] tracking-tight"
            style={{ color: t.primaryColor, fontFamily: `'${t.fontHeadline}', Georgia, serif` }}
          >
            {title}
          </p>
        )}
        {text(subtitle) && (
          <p className="mt-1.5 text-[10px] leading-relaxed line-clamp-3" style={{ color: '#55433e' }}>
            {subtitle}
          </p>
        )}
        {(text(cta) || text(secondaryCta)) && (
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {text(cta) && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[8px] uppercase tracking-wider"
                style={{
                  backgroundColor: t.secondaryColor,
                  color: t.buttonTextColor,
                  fontFamily: `'${t.fontButton}', system-ui, sans-serif`,
                }}
              >
                {cta}
                <span className="material-symbols-outlined" style={{ fontSize: 11 }}>arrow_forward</span>
              </span>
            )}
            {text(secondaryCta) && (
              <span
                className="inline-flex items-center px-2.5 py-1 rounded bg-white text-[8px] uppercase tracking-wider"
                style={{ color: '#231917', fontFamily: `'${t.fontButton}', system-ui, sans-serif` }}
              >
                {secondaryCta}
              </span>
            )}
          </div>
        )}
        {(noteTitle || noteSubtitle) && (
          <div className="mt-3">
            {noteTitle && (
              <p className="text-[11px] leading-none" style={{ color: t.primaryColor, fontFamily: `'${t.fontHeadline}', Georgia, serif` }}>
                {noteTitle}
              </p>
            )}
            {noteSubtitle && (
              <p className="text-[8px] mt-0.5" style={{ color: '#88726d' }}>{noteSubtitle}</p>
            )}
          </div>
        )}
      </div>
      {image && (
        <div className="relative">
          <div className="rounded-lg overflow-hidden aspect-[5/4] bg-[#f7e4df]">
            <img alt={text(title)} src={image} className="w-full h-full object-cover" />
          </div>
          {(badgeTitle || badgeSubtitle) && (
            <div className="absolute bottom-1.5 left-1.5 right-1.5 bg-white/95 rounded px-1.5 py-1 shadow">
              {badgeTitle && (
                <p
                  className="text-[6px] uppercase tracking-wider truncate"
                  style={{ color: t.secondaryColor, fontFamily: `'${t.fontBadge}', system-ui, sans-serif` }}
                >
                  {badgeTitle}
                </p>
              )}
              {badgeSubtitle && (
                <p
                  className="text-[9px] leading-tight truncate"
                  style={{ color: t.primaryColor, fontFamily: `'${t.fontHeadline}', Georgia, serif` }}
                >
                  {badgeSubtitle}
                </p>
              )}
            </div>
          )}
          {(pillTitle || pillText) && (
            <div className="absolute -top-1 -right-1 bg-white rounded px-1.5 py-1 shadow max-w-[96px]">
              {pillTitle && (
                <span className="block text-[6px] uppercase tracking-widest" style={{ color: '#88726d' }}>
                  {pillTitle}
                </span>
              )}
              {pillText && (
                <p className="text-[8px] leading-tight line-clamp-2" style={{ color: t.primaryColor }}>{pillText}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function FoUniverseCard({ theme = FO_PREVIEW_DEFAULTS, name, description, image, vedette }) {
  const t = { ...FO_PREVIEW_DEFAULTS, ...theme }
  return (
    <div className="rounded-lg overflow-hidden bg-[#fff1ed] shadow-sm">
      <div className="relative aspect-[16/10] bg-[#f7e4df]">
        {image ? (
          <img alt={text(name)} src={image} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[#dbc1ba]">
            <span className="material-symbols-outlined text-xl">image</span>
          </div>
        )}
        {vedette && (
          <span
            className="absolute top-2 left-2 bg-white/90 text-[7px] uppercase tracking-widest px-1.5 py-0.5 rounded inline-flex items-center gap-0.5"
            style={{ color: t.primaryColor, fontFamily: `'${t.fontBadge}', system-ui, sans-serif` }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 10 }}>star</span>
            Vedette
          </span>
        )}
      </div>
      <div className="p-2.5">
        <p className="text-[13px] leading-tight" style={{ color: t.primaryColor, fontFamily: `'${t.fontHeadline}', Georgia, serif` }}>
          {text(name) || 'Catégorie'}
        </p>
        {text(description) && (
          <p className="mt-1 text-[9px] leading-relaxed line-clamp-2" style={{ color: '#55433e' }}>
            {description}
          </p>
        )}
        <p
          className="mt-2 text-[8px] uppercase tracking-wider inline-flex items-center gap-0.5"
          style={{ color: t.primaryColor, fontFamily: `'${t.fontButton}', system-ui, sans-serif` }}
        >
          Voir {text(name) || 'la sélection'}
          <span className="material-symbols-outlined" style={{ fontSize: 11 }}>arrow_forward</span>
        </p>
      </div>
    </div>
  )
}

export function FoProductCardPreview({
  theme = FO_PREVIEW_DEFAULTS,
  name,
  category,
  image,
  price,
  comparePrice,
  badge,
  swatches = [],
  highlight = false,
}) {
  const t = { ...FO_PREVIEW_DEFAULTS, ...theme }
  return (
    <div
      className="flex flex-col bg-white rounded-lg overflow-hidden shadow-sm"
      style={highlight ? { boxShadow: `0 0 0 2px ${t.secondaryColor}80` } : undefined}
    >
      <div className="relative aspect-[4/5] bg-[#f7e4df]">
        {image ? (
          <img alt={text(name)} src={image} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[#dbc1ba]">
            <span className="material-symbols-outlined text-lg">image</span>
          </div>
        )}
        {text(badge) && (
          <span
            className="absolute top-1.5 left-1.5 text-[7px] uppercase tracking-widest px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: t.secondaryColor,
              color: t.buttonTextColor,
              fontFamily: `'${t.fontBadge}', system-ui, sans-serif`,
            }}
          >
            {badge}
          </span>
        )}
      </div>
      <div className="p-2 flex flex-col gap-0.5">
        {text(category) && <p className="text-[8px] truncate" style={{ color: '#88726d' }}>{category}</p>}
        <p
          className="text-[11px] leading-tight line-clamp-2"
          style={{ color: t.primaryColor, fontFamily: `'${t.fontHeadline}', Georgia, serif` }}
        >
          {text(name) || 'Nom du produit'}
        </p>
        {swatches.length > 0 && (
          <div className="flex gap-1 mt-1">
            {swatches.slice(0, 4).map((c) => (
              <span key={c} className="w-2.5 h-2.5 rounded-full ring-1 ring-[#dbc1ba]" style={{ backgroundColor: c }} />
            ))}
          </div>
        )}
        {(price || comparePrice) && (
          <div className="flex items-center justify-between mt-1">
            <span className="text-[10px] font-bold" style={{ fontFamily: `'${t.fontButton}', system-ui, sans-serif` }}>
              {price || ''}
            </span>
            {comparePrice && (
              <span className="text-[8px] line-through" style={{ color: '#88726d' }}>{comparePrice}</span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function SectionHeading({ theme, eyebrow, title, intro }) {
  if (!text(eyebrow) && !text(title) && !text(intro)) return null
  return (
    <div className="mb-2">
      {text(eyebrow) && (
        <p
          className="text-[7px] uppercase tracking-widest"
          style={{ color: theme.secondaryColor, fontFamily: `'${theme.fontBadge}', system-ui, sans-serif` }}
        >
          {eyebrow}
        </p>
      )}
      {text(title) && (
        <p
          className="text-[13px] leading-tight mt-0.5"
          style={{ color: theme.primaryColor, fontFamily: `'${theme.fontHeadline}', Georgia, serif` }}
        >
          {title}
        </p>
      )}
      {text(intro) && (
        <p className="text-[8px] mt-1 leading-relaxed line-clamp-2" style={{ color: '#55433e' }}>{intro}</p>
      )}
    </div>
  )
}

/**
 * Réplique de la page d'accueil — chaque texte, image et prix vient du backend.
 * `content` / `featuredProducts` / `hotspots` permettent de brancher un
 * formulaire en cours d'édition pour un aperçu en temps réel.
 */
export function FoHomePreview({
  themeOverride,
  url = 'localhost:3001',
  content: contentOverride,
  featuredProducts: featuredOverride,
  hotspots: hotspotsOverride,
}) {
  const data = useFoPreviewData()
  const theme = { ...data.theme, ...(themeOverride || {}) }
  const content = contentOverride || data.content
  const banner = data.heroBanner
  const universes = data.categories.slice(0, 2)
  const products = (featuredOverride || data.featuredProducts).slice(0, 4)
  const benefits = (content?.benefits || []).filter((b) => text(b?.title) || text(b?.text) || text(b?.icon))
  const reassurance = (content?.reassurance || []).filter((r) => text(r?.title) || text(r?.text) || text(r?.icon))
  const hotspots = (hotspotsOverride || content?.lookHotspots || []).filter((h) => h?.product || h?.productId)
  const hasManifesto = text(content?.manifestoTitle) || text(content?.manifestoBody) || text(content?.manifestoImageUrl)
  const hasLook = text(content?.lookImageUrl)

  const heroImage = banner?.imageUrl || banner?.bannerUrl || banner?.mobileImageUrl || null
  const hasHero = Boolean(banner)

  return (
    <FoShopPreview theme={theme} url={url} promoBar={content?.promoBarText}>
      {hasHero && (
        <FoHeroPreview
          theme={theme}
          eyebrow={content?.heroEyebrow}
          title={banner?.titre}
          subtitle={banner?.sousTitre}
          image={heroImage}
          cta={banner?.ctaTexte}
          secondaryCta={content?.heroSecondaryCtaText}
          note={{ title: content?.heroNoteTitle, subtitle: content?.heroNoteSubtitle }}
          badge={{ title: content?.heroBadgeTitle, subtitle: content?.heroBadgeSubtitle }}
          pill={{ title: content?.heroPillTitle, text: content?.heroPillText }}
        />
      )}

      {universes.length > 0 && (
        <div className="px-3 pt-3">
          <SectionHeading
            theme={theme}
            eyebrow={content?.universesEyebrow}
            title={content?.universesTitle}
            intro={content?.universesIntro}
          />
          <div className="grid grid-cols-2 gap-2">
            {universes.map((cat) => (
              <FoUniverseCard
                key={cat.id || cat.slug}
                theme={theme}
                name={cat.name}
                description={cat.description}
                image={cat.imageUrl}
                vedette={cat.vedette}
              />
            ))}
          </div>
        </div>
      )}

      {products.length > 0 && (
        <div className="px-3 pt-3">
          <SectionHeading theme={theme} eyebrow={content?.productsEyebrow} title={content?.productsTitle} />
          <div className="grid grid-cols-2 gap-2">
            {products.map((p) => (
              <FoProductCardPreview
                key={p.id}
                theme={theme}
                name={p.nom}
                category={p.categoryNom || p.parentCategoryNom}
                image={p.imageUrl}
                price={formatPreviewPrice(previewPrice(p))}
                badge={previewBadge(p)}
                swatches={previewSwatches(p)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Savoir-faire : manifeste + bénéfices */}
      {(hasManifesto || benefits.length > 0) && (
        <div className="px-3 pt-3">
          <div className={`gap-2 ${text(content?.manifestoImageUrl) ? 'grid grid-cols-2 items-center' : ''}`}>
            {text(content?.manifestoImageUrl) && (
              <div className="relative rounded-lg overflow-hidden aspect-[4/3] bg-[#f7e4df]">
                <img alt={text(content?.manifestoTitle)} src={content.manifestoImageUrl} className="w-full h-full object-cover" />
                {text(content?.manifestoCaptionText) && (
                  <div className="absolute bottom-1 left-1 right-1 bg-white/95 rounded px-1.5 py-1">
                    <p
                      className="text-[6px] uppercase tracking-wider truncate"
                      style={{ color: theme.secondaryColor, fontFamily: `'${theme.fontBadge}', system-ui, sans-serif` }}
                    >
                      {content.manifestoCaptionText}
                    </p>
                  </div>
                )}
              </div>
            )}
            <div className="min-w-0">
              <SectionHeading
                theme={theme}
                eyebrow={content?.manifestoCaptionTitle}
                title={content?.manifestoTitle}
                intro={content?.manifestoBody}
              />
              {text(content?.manifestoQuote) && (
                <p
                  className="text-[9px] italic leading-snug line-clamp-2"
                  style={{ color: theme.primaryColor, fontFamily: `'${theme.fontHeadline}', Georgia, serif` }}
                >
                  {content.manifestoQuote}
                </p>
              )}
              {text(content?.manifestoCtaText) && (
                <span
                  className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded text-[8px] uppercase tracking-wider"
                  style={{
                    backgroundColor: theme.secondaryColor,
                    color: theme.buttonTextColor,
                    fontFamily: `'${theme.fontButton}', system-ui, sans-serif`,
                  }}
                >
                  {content.manifestoCtaText}
                  <span className="material-symbols-outlined" style={{ fontSize: 11 }}>arrow_forward</span>
                </span>
              )}
            </div>
          </div>
          {benefits.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5 mt-2">
              {benefits.slice(0, 3).map((item, i) => (
                <div key={item.id || i} className="rounded-lg bg-[#fff1ed] p-1.5">
                  {text(item.icon) && (
                    <span
                      className="material-symbols-outlined mb-0.5"
                      style={{ fontSize: 13, color: theme.buttonColor }}
                    >
                      {item.icon}
                    </span>
                  )}
                  {text(item.title) && (
                    <p
                      className="text-[8px] leading-tight"
                      style={{ color: theme.primaryColor, fontFamily: `'${theme.fontHeadline}', Georgia, serif` }}
                    >
                      {item.title}
                    </p>
                  )}
                  {text(item.text) && (
                    <p className="text-[6px] mt-0.5 leading-snug line-clamp-2" style={{ color: '#55433e' }}>{item.text}</p>
                  )}
                  {text(item.caption) && (
                    <p
                      className="text-[6px] mt-0.5 uppercase tracking-wider truncate"
                      style={{ color: theme.secondaryColor }}
                    >
                      {item.caption}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Shop the look */}
      {hasLook && (
        <div className="px-3 pt-3">
          <SectionHeading theme={theme} eyebrow={content?.lookEyebrow} title={content?.lookTitle} />
          <div className="relative rounded-lg overflow-hidden aspect-[16/10] bg-[#f7e4df]">
            <img alt={text(content?.lookTitle)} src={content.lookImageUrl} className="w-full h-full object-cover" />
            {hotspots.map((spot, i) => (
              <span
                key={spot.id || spot.productId || i}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full flex items-center justify-center shadow"
                style={{
                  left: `${Number(spot.xPercent) || 50}%`,
                  top: `${Number(spot.yPercent) || 50}%`,
                  backgroundColor: theme.secondaryColor,
                  color: theme.buttonTextColor,
                }}
                title={spot.product?.nom || ''}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 9 }}>add</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Réassurance */}
      {reassurance.length > 0 && (
        <div className="px-3 pt-3">
          <div className="grid grid-cols-2 gap-1.5">
            {reassurance.slice(0, 4).map((item, i) => (
              <div key={item.id || i} className="flex items-center gap-1.5 rounded bg-[#f7e4df]/70 px-1.5 py-1 min-w-0">
                {text(item.icon) && (
                  <span
                    className="material-symbols-outlined flex-shrink-0"
                    style={{ fontSize: 13, color: theme.buttonColor }}
                  >
                    {item.icon}
                  </span>
                )}
                <div className="min-w-0">
                  {text(item.title) && (
                    <p
                      className="text-[7px] font-bold uppercase tracking-wider truncate"
                      style={{ color: theme.primaryColor }}
                    >
                      {item.title}
                    </p>
                  )}
                  {text(item.text) && (
                    <p className="text-[6px] truncate" style={{ color: '#55433e' }}>{item.text}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(text(content?.newsletterTitle) || text(content?.newsletterSubtitle)) && (
        <div className="px-3 pt-3 pb-3">
          <div className="rounded-lg bg-[#f7e4df]/70 p-2.5">
            {text(content?.newsletterTitle) && (
              <p
                className="text-[11px] leading-tight"
                style={{ color: theme.primaryColor, fontFamily: `'${theme.fontHeadline}', Georgia, serif` }}
              >
                {content.newsletterTitle}
              </p>
            )}
            {text(content?.newsletterSubtitle) && (
              <p className="text-[8px] mt-0.5" style={{ color: '#55433e' }}>{content.newsletterSubtitle}</p>
            )}
            <div className="flex gap-1 mt-1.5">
              <span className="flex-1 bg-white rounded px-1.5 py-1 text-[7px]" style={{ color: '#88726d' }}>
                {text(content?.newsletterPlaceholder) || 'Votre adresse email...'}
              </span>
              <span
                className="px-2 py-1 rounded text-[7px] uppercase tracking-wider"
                style={{
                  backgroundColor: theme.buttonColor,
                  color: theme.buttonTextColor,
                  fontFamily: `'${theme.fontButton}', system-ui, sans-serif`,
                }}
              >
                {text(content?.newsletterButtonText) || "S'inscrire"}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="pb-3" />

      {data.loaded && !hasHero && universes.length === 0 && products.length === 0 && (
        <div className="p-4 text-center text-[10px]" style={{ color: '#88726d' }}>
          Aucun contenu d’accueil publié — ajoutez une bannière hero, des catégories ou des produits mis en avant.
        </div>
      )}
    </FoShopPreview>
  )
}

export function FoPreviewPanel({ title = 'Aperçu Front Office', children, footer }) {
  return (
    <div className="bg-white rounded-custom border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
        <span className="material-symbols-outlined text-brand text-lg">storefront</span>
        <h2 className="text-sm font-bold text-slate-700">{title}</h2>
        <span className="ml-auto relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand/60 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-brand" />
        </span>
      </div>
      <div className="p-4">
        {children}
        {footer}
      </div>
    </div>
  )
}

export function FoPreviewBadges({ items = [] }) {
  const visible = items.filter(Boolean)
  if (!visible.length) return null
  return (
    <div className="flex flex-wrap gap-1.5 mt-3">
      {visible.map((item) => (
        <span key={item} className="text-[9px] font-bold uppercase tracking-wider text-brand bg-brand/10 px-2 py-0.5 rounded-full">
          {item}
        </span>
      ))}
    </div>
  )
}

export function BoAdminPreview({ settings = {} }) {
  const radius = settings.borderRadius ?? 12
  const sidebar = settings.sidebarColor || settings.primaryColor || '#004D40'
  const button = settings.buttonColor || settings.primaryColor || '#004D40'
  const badge = settings.badgeColor || '#EC5B13'
  const heading = settings.fontPrimary || 'Public Sans'
  const body = settings.fontSecondary || 'Public Sans'
  const buttonFont = settings.fontButton || heading
  const logo = settings.logoMain || settings.logoLight || ''
  const scale = Number(settings.logoScale) > 0 ? Number(settings.logoScale) / 100 : 1
  const align = settings.logoAlign || 'left'

  return (
    <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 shadow-sm">
      <BrowserChrome url="localhost:3000/dashboard" />
      <div className="flex min-h-[220px]">
        <div className="w-[38%] bg-white border-r border-slate-100 p-2 flex flex-col gap-1">
          {settings.showLogo !== false && (
            <div className={`px-1 py-1.5 mb-1 flex ${align === 'center' ? 'justify-center' : 'justify-start'}`}>
              {logo ? (
                <img
                  alt="Logo"
                  src={logo}
                  className="w-auto object-contain max-w-full"
                  style={{ height: `${Math.round(20 * scale)}px` }}
                />
              ) : (
                <span className="text-[10px] font-bold" style={{ color: sidebar, fontFamily: heading }}>Admin</span>
              )}
            </div>
          )}
          {[
            { icon: 'dashboard', label: 'Tableau de bord', active: true },
            { icon: 'inventory_2', label: 'Produits', active: false },
            { icon: 'shopping_cart', label: 'Commandes', active: false },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-[9px]"
              style={{
                backgroundColor: item.active ? `${sidebar}14` : 'transparent',
                color: item.active ? sidebar : '#64748b',
                fontFamily: settings.fontSidebar || body,
                fontWeight: item.active ? 600 : 500,
              }}
            >
              {settings.showIcons !== false && (
                <span className="material-symbols-outlined" style={{ fontSize: 13 }}>{item.icon}</span>
              )}
              {item.label}
            </div>
          ))}
        </div>
        <div className="flex-1 p-3 space-y-2.5">
          <p className="text-[12px] font-bold text-slate-800" style={{ fontFamily: heading }}>
            Commandes récentes
          </p>
          <p className="text-[9px] text-slate-500" style={{ fontFamily: body }}>
            Gérez et suivez les commandes.
          </p>
          <div className="flex gap-1.5">
            <span
              className="px-2.5 py-1 text-[8px] font-bold text-white"
              style={{ backgroundColor: button, borderRadius: `${radius}px`, fontFamily: buttonFont }}
            >
              Ajouter
            </span>
            <span
              className="px-2 py-1 text-[8px] font-bold uppercase"
              style={{
                backgroundColor: `${badge}1A`,
                color: badge,
                borderRadius: `${Math.max(radius * 0.6, 3)}px`,
                fontFamily: settings.fontBadge || body,
              }}
            >
              Best sellers
            </span>
          </div>
          <div className="bg-white border border-slate-200 overflow-hidden" style={{ borderRadius: `${radius}px` }}>
            <div className="flex px-2 py-1.5 text-[7px] font-bold uppercase text-slate-400 border-b border-slate-100 bg-slate-50">
              <span className="w-1/2">Produit</span>
              <span className="w-1/2 text-right">Prix</span>
            </div>
            <div className="flex px-2 py-1.5 text-[9px]" style={{ fontFamily: body }}>
              <span className="w-1/2 text-slate-700">Article A</span>
              <span className="w-1/2 text-right font-bold" style={{ color: settings.primaryColor || sidebar }}>89 DT</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
