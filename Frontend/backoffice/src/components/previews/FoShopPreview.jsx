import { useEffect, useState } from 'react'
import { appearanceApi } from '../../api/appearanceApi'
import { homeContentApi } from '../../api/homeContentApi'
import { bannerApi } from '../../api/bannerApi'
import { categoryApi } from '../../api/categoryApi'
import { pageContentApi } from '../../api/pageContentApi'
import { mergePage } from '../../utils/pageDefaults'
import { FRONTOFFICE_URL } from '../../config'

export const FO_PREVIEW_DEFAULTS = {
  brandName: 'Maloo',
  slogan: 'Furniture & Décor',
  logo: '/brand/maloo-wordmark-midnight.png',
  logoScale: 100,
  logoAlign: 'left',
  primaryColor: '#141414',
  secondaryColor: '#935727',
  buttonColor: '#935727',
  buttonTextColor: '#F7F3EC',
  badgeColor: '#646428',
  fontHeadline: 'Sackers Gothic',
  fontBody: 'Jost',
  fontButton: 'Sackers Gothic',
  fontBadge: 'Sackers Gothic',
}

export function themeFromAppearance(fo = {}) {
  return {
    ...FO_PREVIEW_DEFAULTS,
    brandName: fo.brandName || FO_PREVIEW_DEFAULTS.brandName,
    slogan: fo.slogan || FO_PREVIEW_DEFAULTS.slogan,
    logo: fo.logoNavbar || fo.logoMain || FO_PREVIEW_DEFAULTS.logo,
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

/** Priorité 1 d'abord ; à égalité, ordre puis ancienneté — même règle que la boutique. */
function byPriority(a, b) {
  return (a.priorite ?? 99) - (b.priorite ?? 99) || (a.ordre ?? 99) - (b.ordre ?? 99) || (a.id ?? 0) - (b.id ?? 0)
}

/** Bannières qu'un visiteur voit pour une position, dans l'ordre d'affichage. */
export function liveBanners(banners, position) {
  const list = Array.isArray(banners) ? banners : banners?.data || []
  return list
    .filter((b) => b && b.position === position && b.actif !== false && isLive(b))
    .filter((b) => !b.audience || b.audience === 'ALL')
    .filter((b) => text(b.titre) || text(b.imageUrl))
    .sort(byPriority)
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
  heroBanners: [],
  promoBanner: null,
  categories: [],
  allCategories: [],
  pages: {},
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
      cached('pages', () => pageContentApi.getAll()),
    ]).then(([fo, content, banners, cats, pages]) => {
      if (!alive) return
      const heroes = liveBanners(banners, 'HOMEPAGE_HERO')
      setData({
        theme: themeFromAppearance(fo || {}),
        content: content || null,
        heroBanner: heroes[0] || null,
        heroBanners: heroes,
        promoBanner: liveBanners(banners, 'SECTION_PROMO')[0] || null,
        categories: mapPreviewCategories(cats),
        allCategories: Array.isArray(cats) ? cats : cats?.data || [],
        pages: pages && typeof pages === 'object' ? pages : {},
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

/* ── Palette & helpers — mêmes valeurs que le Front Office ─── */
const SURFACE = '#F7F3EC'
const HERO_BG = '#F1ECE4'
const TILE_BG = '#ECE6DC'
const INK = '#141414'
const MUTED = '#4A4540'
const LINE = '#D6CCBC'
const IVORY = '#F7F3EC'
const WORDMARK = '/brand/maloo-wordmark-midnight.png'

function stack(fontName) {
  return `'${fontName}', 'Jost', system-ui, sans-serif`
}

/** « Formes douces, jours clairs » → ['Formes', 'douces', 'jours', 'clairs'] (même règle que la boutique). */
export function previewWords(value) {
  return String(value || '')
    .split(/[\s,·&/]+/)
    .map((w) => w.trim())
    .filter(Boolean)
}

/* ── Chrome ────────────────────────────────────────────────── */
function usePreviewFonts(names) {
  const key = names.filter(Boolean).join('|')
  useEffect(() => {
    // Polices auto-hébergées (index.css) : Google Fonts ne les connaît pas.
    const SELF_HOSTED = ['Sackers Gothic']
    const unique = [...new Set(key.split('|').filter(Boolean))].filter((f) => !SELF_HOSTED.includes(f))
    if (!unique.length) return
    let link = document.getElementById('fo-preview-fonts')
    if (!link) {
      link = document.createElement('link')
      link.id = 'fo-preview-fonts'
      link.rel = 'stylesheet'
      document.head.appendChild(link)
    }
    const families = unique
      .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:ital,wght@0,300;0,400;0,500;0,600;0,700`)
      .join('&')
    link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`
  }, [key])
}

function BrowserChrome({ url }) {
  return (
    <div className="bg-[#E9E2D6] px-3 py-2 flex items-center gap-2">
      <div className="flex gap-1">
        <div className="w-2.5 h-2.5 rounded-full bg-[#d9cfc0]" />
        <div className="w-2.5 h-2.5 rounded-full bg-[#d9cfc0]" />
        <div className="w-2.5 h-2.5 rounded-full bg-[#d9cfc0]" />
      </div>
      <div className="flex-1 bg-white/80 px-2 py-0.5 text-[9px] text-[#7a7065] font-mono truncate">{url}</div>
    </div>
  )
}

function Eyebrow({ theme, children, color = MUTED, size = 6 }) {
  return (
    <span
      className="block uppercase"
      style={{ color, fontFamily: stack(theme.fontBadge), fontSize: size, letterSpacing: '0.32em', lineHeight: 1.7 }}
    >
      {children}
    </span>
  )
}

function PreviewButton({ theme, children }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 h-[19px] px-2.5 whitespace-nowrap"
      style={{
        backgroundColor: theme.buttonColor,
        color: theme.buttonTextColor,
        fontFamily: stack(theme.fontButton),
        fontSize: 6.5,
        letterSpacing: '0.08em',
      }}
    >
      {children}
      <span className="material-symbols-outlined" style={{ fontSize: 8, fontWeight: 300 }}>arrow_forward</span>
    </span>
  )
}

/** Mots empilés, filet en dessous — `.maloo-stack` du site. */
function StackedWords({ theme, words, color = MUTED }) {
  if (!words.length) return null
  return (
    <div
      className="flex flex-col gap-[3px] uppercase leading-none"
      style={{ color, fontFamily: stack(theme.fontBadge), fontSize: 5.5, letterSpacing: '0.34em' }}
    >
      {words.map((w, i) => (
        <span key={`${w}-${i}`}>{w}</span>
      ))}
      <span className="block w-3 h-px mt-1" style={{ backgroundColor: color }} />
    </div>
  )
}

const SOCIAL_ICONS = [
  <svg key="ig" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[8px] h-[8px]">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
  </svg>,
  <svg key="fb" viewBox="0 0 24 24" fill="currentColor" className="w-[8px] h-[8px]">
    <path d="M12 2a10 10 0 0 0-1.6 19.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 12 2Z" />
  </svg>,
]

function FoFooterPreview({ theme }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t" style={{ borderColor: LINE }}>
      <div className="flex items-center gap-3 min-w-0">
        <img alt={theme.brandName} src={WORDMARK} className="h-[9px] w-auto object-contain" />
        {text(theme.slogan) && (
          <span className="truncate">
            <Eyebrow theme={theme} size={5}>{theme.slogan}</Eyebrow>
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 flex-shrink-0" style={{ color: INK, fontSize: 7 }}>
        <span>Boutique</span>
        <span>Atelier</span>
        <span className="w-px h-3" style={{ backgroundColor: LINE }} />
        {SOCIAL_ICONS}
      </div>
    </div>
  )
}

/**
 * Cadre navigateur + en-tête de la boutique : logo à gauche, liens texte à droite.
 * `overlay` : l'en-tête flotte, transparent, au-dessus du hero (comme sur l'accueil).
 * `footer`  : ajoute le pied de page d'une ligne.
 * `promoBar` : texte de la barre d'annonce (par défaut celui de Contenu Accueil ; '' pour la masquer).
 * (`categories` est accepté pour compatibilité : la boutique ne l'affiche plus.)
 */
// eslint-disable-next-line no-unused-vars
export function FoShopPreview({ theme, url = 'localhost:3001', overlay = false, footer = false, categories, promoBar, children }) {
  const data = useFoPreviewData()
  const promo = text(promoBar ?? data.content?.promoBarText)
  const t = { ...FO_PREVIEW_DEFAULTS, ...(theme || data.theme) }
  const scale = Math.min(2, Math.max(0.5, Number(t.logoScale) > 0 ? Number(t.logoScale) / 100 : 1))
  const logoHeight = Math.round(11 * scale)
  usePreviewFonts([t.fontHeadline, t.fontBody, t.fontButton, t.fontBadge])

  return (
    <div
      className="overflow-hidden border border-[#D6CCBC] shadow-sm"
      style={{ background: SURFACE, color: INK, fontFamily: stack(t.fontBody) }}
    >
      <BrowserChrome url={url} />
      <div className="relative">
        <div className={overlay ? 'absolute inset-x-0 top-0 z-10' : ''}>
        {promo && (
          <div
            className="px-6 py-[5px] text-center uppercase truncate"
            style={{ background: t.primaryColor, color: IVORY, fontFamily: stack(t.fontBadge), fontSize: 5.5, letterSpacing: '0.24em' }}
          >
            {promo}
          </div>
        )}
        <div
          className={`${overlay ? '' : 'border-b'} h-9 px-4 flex items-center justify-between gap-3`}
          style={overlay ? undefined : { background: SURFACE, borderColor: LINE }}
        >
          {t.logo ? (
            <img alt={t.brandName || 'Logo'} src={t.logo} className="w-auto object-contain max-w-[80px]" style={{ height: logoHeight }} />
          ) : (
            <span className="text-[11px] leading-none" style={{ color: t.primaryColor, fontFamily: stack(t.fontHeadline) }}>
              {t.brandName}
            </span>
          )}
          <nav className="flex items-center gap-3 whitespace-nowrap" style={{ color: INK, fontSize: 7, letterSpacing: '0.02em' }}>
            <span>Boutique</span>
            <span>Atelier</span>
            <span className="flex items-center gap-1.5 ml-0.5">
              <span className="material-symbols-outlined" style={{ fontSize: 11, fontWeight: 300 }}>person</span>
              <span className="material-symbols-outlined" style={{ fontSize: 11, fontWeight: 300 }}>shopping_bag</span>
            </span>
          </nav>
        </div>
        </div>
        {children}
        {footer && <FoFooterPreview theme={t} />}
      </div>
    </div>
  )
}

/**
 * Hero de l'accueil : fond clair, photo à droite fondue vers la gauche,
 * texte à gauche, mots empilés en haut à droite.
 * (`secondaryCta`, `note`, `badge` sont acceptés pour compatibilité : le hero ne les affiche plus.)
 */
export function FoHeroPreview({
  theme = FO_PREVIEW_DEFAULTS,
  eyebrow,
  title,
  subtitle,
  image,
  cta,
  pill,
  words,
  underHeader = false,
  previousImage = null,
  animation = null,
  seconds = 6,
  slideIndex = 0,
  slideCount = 1,
  onSelect,
}) {
  const t = { ...FO_PREVIEW_DEFAULTS, ...theme }
  const stacked = words || previewWords(pill?.text)
  const mask = 'linear-gradient(to right, transparent 0%, #000 34%)'
  const imgStyle = { objectPosition: '70% 50%', WebkitMaskImage: mask, maskImage: mask }
  const transition = animation ? `fo-prev-${animation}` : ''

  return (
    <div className="relative overflow-hidden min-h-[220px] flex items-center" style={{ background: HERO_BG }}>
      {previousImage && previousImage !== image && (
        <img alt="" src={previousImage} className="absolute inset-y-0 right-0 h-full w-[72%] object-cover" style={imgStyle} />
      )}
      {image && (
        <img
          key={`${slideIndex}-${image}`}
          alt=""
          src={image}
          className={`absolute inset-y-0 right-0 h-full w-[72%] object-cover ${transition}`}
          style={animation === 'ken-burns' ? { ...imgStyle, animationDuration: `${seconds + 1.5}s` } : imgStyle}
        />
      )}
      <div key={`text-${slideIndex}`} className={`relative z-[1] px-4 ${underHeader ? 'pt-16' : 'pt-6'} pb-8 max-w-[64%] ${animation ? 'fo-prev-fade' : ''}`}>
        {text(eyebrow) && (
          <div className="mb-2.5">
            <Eyebrow theme={t}>{eyebrow}</Eyebrow>
          </div>
        )}
        {text(title) && (
          <p
            className={`${text(title).length > 22 ? 'text-[16px]' : 'text-[21px]'} leading-[1.04] mb-2.5`}
            style={{ color: t.primaryColor, fontFamily: stack(t.fontHeadline), fontWeight: 300, textWrap: 'balance' }}
          >
            {title}
          </p>
        )}
        {text(subtitle) && (
          <p className="text-[7.5px] leading-[1.6] max-w-[150px] mb-3.5 line-clamp-4" style={{ color: MUTED }}>
            {subtitle}
          </p>
        )}
        {text(cta) && <PreviewButton theme={t}>{cta}</PreviewButton>}
      </div>
      {stacked.length > 0 && (
        <div className={`absolute ${underHeader ? 'top-16' : 'top-6'} right-4 z-[1]`}>
          <StackedWords theme={t} words={stacked} color={`${INK}BF`} />
        </div>
      )}
      {slideCount > 1 && (
        <div className="absolute left-4 bottom-2.5 z-[1] flex items-center gap-2">
          <Eyebrow theme={t} size={5}>
            {String(slideIndex + 1).padStart(2, '0')} / {String(slideCount).padStart(2, '0')}
          </Eyebrow>
          <div className="flex items-center gap-1">
            {Array.from({ length: slideCount }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onSelect?.(i)}
                className="py-1"
                aria-label={`Bannière ${i + 1}`}
              >
                <span className="block w-4 h-px overflow-hidden" style={{ background: `${INK}40` }}>
                  {i === slideIndex && (
                    <span
                      key={`bar-${slideIndex}`}
                      className={`block h-full ${animation ? 'fo-prev-progress' : ''}`}
                      style={{ background: INK, animationDuration: `${seconds}s` }}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function FoUniverseCard({ theme = FO_PREVIEW_DEFAULTS, name, description, image, vedette }) {
  const t = { ...FO_PREVIEW_DEFAULTS, ...theme }
  return (
    <div className="overflow-hidden">
      <div className="relative aspect-[16/10]" style={{ background: TILE_BG }}>
        {image ? (
          <img alt={text(name)} src={image} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center" style={{ color: LINE }}>
            <span className="material-symbols-outlined text-xl">image</span>
          </div>
        )}
        {vedette && (
          <span className="absolute top-2 left-2 px-1.5 py-1" style={{ background: `${SURFACE}F2` }}>
            <Eyebrow theme={t} size={5} color={INK}>Vedette</Eyebrow>
          </span>
        )}
      </div>
      <div className="pt-2 text-center">
        <p className="text-[11px] leading-tight" style={{ color: t.primaryColor, fontFamily: stack(t.fontHeadline) }}>
          {text(name) || 'Catégorie'}
        </p>
        {text(description) && (
          <p className="mt-1 text-[8px] leading-relaxed line-clamp-2" style={{ color: MUTED }}>
            {description}
          </p>
        )}
      </div>
    </div>
  )
}

/**
 * Carte produit — `ProductTile` du site : image carrée sur fond lin,
 * nom centré, matière en capitales espacées, prix.
 * (`badge` / `swatches` sont acceptés pour compatibilité : la carte ne les affiche plus.)
 */
export function FoProductCardPreview({
  theme = FO_PREVIEW_DEFAULTS,
  name,
  subtitle,
  category,
  image,
  price,
  comparePrice,
  outOfStock = false,
  highlight = false,
  size = 'md',
}) {
  const t = { ...FO_PREVIEW_DEFAULTS, ...theme }
  const sm = size === 'sm'
  const sub = text(subtitle) || text(category)
  return (
    <div className="flex flex-col" style={highlight ? { outline: `1px solid ${t.secondaryColor}80`, outlineOffset: 4 } : undefined}>
      <div className="relative aspect-square overflow-hidden" style={{ background: TILE_BG }}>
        {image ? (
          <img alt={text(name)} src={image} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center" style={{ color: '#B5AB9C' }}>
            <span className="material-symbols-outlined" style={{ fontSize: sm ? 16 : 26 }}>weekend</span>
          </div>
        )}
        {outOfStock && (
          <span className="absolute top-1.5 left-1.5 px-1.5 py-1" style={{ background: `${SURFACE}F2` }}>
            <Eyebrow theme={t} size={sm ? 4.5 : 6} color={INK}>Épuisé</Eyebrow>
          </span>
        )}
      </div>
      <div className={`flex flex-col items-center text-center ${sm ? 'pt-1.5' : 'pt-3'}`}>
        <p
          className="leading-[1.3] line-clamp-2"
          style={{ color: INK, fontFamily: stack(t.fontHeadline), fontSize: sm ? 7.5 : 12, letterSpacing: '0.02em' }}
        >
          {text(name) || 'Nom du produit'}
        </p>
        {sub && (
          <span className={`${sm ? 'mt-1' : 'mt-2'} line-clamp-1`}>
            <Eyebrow theme={t} size={sm ? 4.5 : 7} color={MUTED}>{sub}</Eyebrow>
          </span>
        )}
        <div className={`${sm ? 'mt-1' : 'mt-1.5'} flex items-baseline gap-1.5`} style={{ letterSpacing: '0.08em' }}>
          {price ? (
            <>
              <span style={{ fontSize: sm ? 6.5 : 10, color: INK }}>{price}</span>
              {comparePrice && (
                <span className="line-through" style={{ fontSize: sm ? 5.5 : 8.5, color: `${MUTED}B3` }}>{comparePrice}</span>
              )}
            </>
          ) : (
            <span style={{ fontSize: sm ? 5.5 : 8.5, color: MUTED }}>Prix sur demande</span>
          )}
        </div>
      </div>
    </div>
  )
}

/** Mêmes règles que la boutique : catégories choisies dans l'ordre, sinon celles cochées « Accueil ». */
function previewHomeCategories(raw, ids) {
  const list = (Array.isArray(raw) ? raw : []).filter((c) => c && text(c.nom) && (!c.statut || c.statut === 'actif'))
  const byId = new Map(list.map((c) => [String(c.id), c]))
  const chosen = Array.isArray(ids) && ids.length
    ? ids.map((id) => byId.get(String(id))).filter(Boolean)
    : list.filter((c) => c.visHomepage && c.parentId == null).sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99))
  return chosen.map((c) => ({
    id: c.id,
    nom: c.nom,
    imageUrl: c.imageUrl || null,
    parentNom: c.parentId != null ? byId.get(String(c.parentId))?.nom || '' : '',
  }))
}

/**
 * Réplique de la page d'accueil (composition TERO) :
 *   1. Hero — bannière prioritaire + sur-titre / mots empilés de « Contenu Accueil »
 *   2. Pièces choisies — les 3 premiers produits mis en avant
 *   3. Notre atelier — image + mots empilés à gauche, texte et bouton à droite
 *   4. Pied de page d'une ligne
 * `content` / `featuredProducts` permettent de brancher un formulaire en cours d'édition.
 */
export function FoHomePreview({
  themeOverride,
  url = 'localhost:3001',
  content: contentOverride,
  featuredProducts: featuredOverride,
  homePage: homePageOverride,
}) {
  const data = useFoPreviewData()
  const theme = { ...FO_PREVIEW_DEFAULTS, ...data.theme, ...(themeOverride || {}) }
  const content = contentOverride || data.content
  const heroes = data.heroBanners || []
  const [slide, setSlide] = useState({ idx: 0, prev: null })
  const idx = heroes.length ? slide.idx % heroes.length : 0
  const banner = heroes[idx] || null
  const prevBanner = slide.prev != null ? heroes[slide.prev] : null
  const seconds = Math.max(3, Number(banner?.dureeSecondes) || 6)
  const promoBanner = data.promoBanner
  const promoImage = promoBanner?.imageUrl || promoBanner?.bannerUrl || null

  // Transition finie : on retire la photo précédente (sinon elle transparaît dans le fondu).
  useEffect(() => {
    if (slide.prev == null) return
    const timer = setTimeout(() => setSlide((cur) => (cur.prev == null ? cur : { ...cur, prev: null })), 1300)
    return () => clearTimeout(timer)
  }, [slide.idx, slide.prev])

  // Même diaporama que la boutique : durée et transition propres à chaque bannière.
  useEffect(() => {
    if (heroes.length <= 1) return
    const timer = setTimeout(() => setSlide({ idx: (idx + 1) % heroes.length, prev: idx }), seconds * 1000)
    return () => clearTimeout(timer)
  }, [idx, heroes.length, seconds])

  const homePage = homePageOverride || mergePage('accueil', data.pages?.accueil)
  const columns = Number(homePage.productsColumns) === 4 ? 4 : 3
  const products = (featuredOverride || data.featuredProducts || []).slice(0, 12)
  const universes = homePage.showCategories ? previewHomeCategories(data.allCategories, homePage.categoryIds) : []
  const heroImage = banner?.imageUrl || banner?.bannerUrl || banner?.mobileImageUrl || null
  const studioWords = previewWords(content?.manifestoCaptionText)
  const showStudio = text(content?.manifestoTitle) || text(content?.manifestoBody) || text(content?.manifestoImageUrl)

  return (
    <FoShopPreview theme={theme} url={url} overlay={Boolean(banner)} footer promoBar={content?.promoBarText ?? ''}>
      {banner && (
        <FoHeroPreview
          theme={theme}
          underHeader
          eyebrow={content?.heroEyebrow}
          title={banner.titre}
          subtitle={banner.sousTitre}
          image={heroImage}
          cta={banner.ctaTexte}
          words={previewWords(content?.heroPillText)}
          previousImage={prevBanner?.imageUrl || null}
          animation={banner.animation || 'fade'}
          seconds={seconds}
          slideIndex={idx}
          slideCount={heroes.length}
          onSelect={(i) => i !== idx && setSlide({ idx: i, prev: idx })}
        />
      )}

      {products.length > 0 && (
        <div className="px-4 pt-5 pb-5">
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <Eyebrow theme={theme}>{text(content?.productsEyebrow) || 'Pièces choisies'}</Eyebrow>
            <span className="inline-flex items-center gap-0.5" style={{ fontSize: 7, color: INK }}>
              Voir tout
              <span className="material-symbols-outlined" style={{ fontSize: 8 }}>arrow_forward</span>
            </span>
          </div>
          <div className="grid gap-x-2 gap-y-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {products.map((p) => (
              <FoProductCardPreview
                key={p.id}
                theme={theme}
                size="sm"
                name={p.nom}
                subtitle={p.matiere}
                category={p.categoryNom}
                image={p.imageUrl}
                price={formatPreviewPrice(previewPrice(p))}
                outOfStock={p.stockStatus === 'Rupture'}
              />
            ))}
          </div>
        </div>
      )}

      {universes.length > 0 && (
        <div className="px-4 pt-1 pb-5">
          <div className="flex items-end justify-between gap-3 mb-2.5">
            <div className="min-w-0">
              {text(homePage.categoriesEyebrow) && <Eyebrow theme={theme}>{homePage.categoriesEyebrow}</Eyebrow>}
              {text(homePage.categoriesTitle) && (
                <p
                  className="text-[11px] leading-[1.1] mt-1.5"
                  style={{ color: theme.primaryColor, fontFamily: stack(theme.fontHeadline), fontWeight: 300 }}
                >
                  {homePage.categoriesTitle}
                </p>
              )}
            </div>
            <span className="inline-flex items-center gap-0.5 shrink-0" style={{ fontSize: 7, color: INK }}>
              Toute la boutique
              <span className="material-symbols-outlined" style={{ fontSize: 8 }}>arrow_forward</span>
            </span>
          </div>
          <div
            className="grid gap-x-2 gap-y-3"
            style={{ gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, universes.length))}, minmax(0, 1fr))` }}
          >
            {universes.map((c) => (
              <div key={c.id} className="min-w-0">
                <div className="relative aspect-[4/5] overflow-hidden" style={{ background: TILE_BG }}>
                  {c.imageUrl ? (
                    <img alt="" src={c.imageUrl} className="absolute inset-0 w-full h-full object-cover" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center" style={{ color: '#B5AB9C' }}>
                      <span className="material-symbols-outlined" style={{ fontSize: 16 }}>weekend</span>
                    </div>
                  )}
                </div>
                <div className="pt-1.5 flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    {c.parentNom && (
                      <span className="block truncate uppercase" style={{ fontFamily: stack(theme.fontBadge), fontSize: 4.5, letterSpacing: '0.3em', color: MUTED }}>
                        {c.parentNom}
                      </span>
                    )}
                    <p className="truncate" style={{ fontFamily: stack(theme.fontHeadline), fontSize: 8, color: INK }}>{c.nom}</p>
                  </div>
                  <span className="material-symbols-outlined" style={{ fontSize: 8, color: INK }}>arrow_forward</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {promoBanner && (
        <div className={`grid ${promoImage ? 'grid-cols-2' : ''}`} style={{ background: '#EFE8DD' }}>
          <div className={`px-4 py-5 flex flex-col justify-center min-w-0 ${promoImage ? '' : 'items-center text-center'}`}>
            <div className="mb-2">
              <Eyebrow theme={theme}>Offre du moment</Eyebrow>
            </div>
            {text(promoBanner.titre) && (
              <p
                className="text-[13px] leading-[1.08] mb-2"
                style={{ color: theme.primaryColor, fontFamily: stack(theme.fontHeadline), fontWeight: 300, textWrap: 'balance' }}
              >
                {promoBanner.titre}
              </p>
            )}
            {text(promoBanner.sousTitre) && (
              <p className="text-[6.5px] leading-[1.6] mb-3 line-clamp-3" style={{ color: MUTED }}>
                {promoBanner.sousTitre}
              </p>
            )}
            {text(promoBanner.ctaTexte) && (
              <div>
                <PreviewButton theme={theme}>{promoBanner.ctaTexte}</PreviewButton>
              </div>
            )}
          </div>
          {promoImage && (
            <div className="relative min-h-[130px]">
              <img alt="" src={promoImage} className="absolute inset-0 w-full h-full object-cover" />
            </div>
          )}
        </div>
      )}

      {showStudio && (
        <div className="grid" style={{ gridTemplateColumns: '58% 42%' }}>
          <div className="relative h-[180px] overflow-hidden" style={{ background: '#E7E0D4' }}>
            {text(content?.manifestoImageUrl) && (
              <img alt="" src={content.manifestoImageUrl} className="absolute inset-0 w-full h-full object-cover" />
            )}
            {studioWords.length > 0 && (
              <>
                <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 to-transparent" />
                <div className="absolute left-4 bottom-4">
                  <StackedWords theme={theme} words={studioWords} color={IVORY} />
                </div>
              </>
            )}
          </div>
          <div className="flex flex-col justify-center px-3.5 py-4 min-w-0">
            {text(content?.manifestoCaptionTitle) && (
              <div className="mb-2">
                <Eyebrow theme={theme}>{content.manifestoCaptionTitle}</Eyebrow>
              </div>
            )}
            {text(content?.manifestoTitle) && (
              <p
                className="text-[13px] leading-[1.08] mb-2"
                style={{ color: theme.primaryColor, fontFamily: stack(theme.fontHeadline), fontWeight: 300, textWrap: 'balance' }}
              >
                {content.manifestoTitle}
              </p>
            )}
            {text(content?.manifestoBody) && (
              <p className="text-[6.5px] leading-[1.6] mb-3 line-clamp-5" style={{ color: MUTED }}>
                {content.manifestoBody}
              </p>
            )}
            <div>
              <PreviewButton theme={theme}>{text(content?.manifestoCtaText) || 'Découvrir la collection'}</PreviewButton>
            </div>
          </div>
        </div>
      )}

      {data.loaded && !banner && products.length === 0 && !showStudio && (
        <div className="p-6 text-center text-[10px]" style={{ color: MUTED }}>
          Aucun contenu d’accueil publié — ajoutez une bannière hero, des produits mis en avant ou le bloc atelier.
        </div>
      )}
    </FoShopPreview>
  )
}

/* ── Pages (Apparence → Pages) ─────────────────────────────── */
function PreviewIcon({ name, size = 9, color = MUTED }) {
  if (!text(name)) return null
  return (
    <span className="material-symbols-outlined" style={{ fontSize: size, color, fontWeight: 300 }}>
      {name}
    </span>
  )
}

function PreviewAccordion({ theme, title, children }) {
  return (
    <div className="border-t py-2" style={{ borderColor: LINE }}>
      <div className="flex items-center justify-between">
        <Eyebrow theme={theme} size={5} color={INK}>{title}</Eyebrow>
        <span className="material-symbols-outlined" style={{ fontSize: 8, color: INK }}>remove</span>
      </div>
      <div className="mt-1.5 space-y-1 text-[6px] leading-[1.6]" style={{ color: MUTED }}>{children}</div>
    </div>
  )
}

function BoutiquePreview({ theme, page, products }) {
  const advantages = (page.advantages || []).filter((a) => text(a?.title) || text(a?.text))
  const image = text(page.imageUrl)
  return (
    <>
      <div className="px-4 py-5 border-b grid gap-3 items-end" style={{ borderColor: LINE, gridTemplateColumns: image ? '1fr 0.8fr' : '1fr' }}>
        <div className="min-w-0">
          {text(page.eyebrow) && (
            <div className="mb-1.5">
              <Eyebrow theme={theme}>{page.eyebrow}</Eyebrow>
            </div>
          )}
          <p className="text-[22px] leading-none" style={{ color: theme.primaryColor, fontFamily: stack(theme.fontHeadline), fontWeight: 300 }}>
            {text(page.title) || 'Boutique'}
          </p>
          {text(page.intro) && (
            <p className="mt-2 text-[7px] leading-[1.6] line-clamp-3" style={{ color: MUTED }}>{page.intro}</p>
          )}
        </div>
        {image && (
          <div className="relative aspect-[4/3] overflow-hidden" style={{ background: TILE_BG }}>
            <img alt="" src={page.imageUrl} className="absolute inset-0 w-full h-full object-cover" />
          </div>
        )}
      </div>
      <div className="px-4 h-7 flex items-center justify-between border-b" style={{ borderColor: LINE }}>
        <div className="flex items-center gap-3">
          <Eyebrow theme={theme} size={5} color={INK}>Tout</Eyebrow>
          <Eyebrow theme={theme} size={5}>Catégories…</Eyebrow>
        </div>
        <Eyebrow theme={theme} size={5} color={INK}>Filtrer</Eyebrow>
      </div>
      <div className="px-4 py-4 grid grid-cols-4 gap-2">
        {(products.length ? products : [{}, {}, {}, {}]).slice(0, 4).map((p, i) => (
          <FoProductCardPreview
            key={p.id || i}
            theme={theme}
            size="sm"
            name={p.nom}
            subtitle={p.matiere}
            image={p.imageUrl}
            price={formatPreviewPrice(previewPrice(p))}
          />
        ))}
      </div>
      {page.showAdvantages !== false && advantages.length > 0 && (
        <div
          className="grid border-t"
          style={{ borderColor: LINE, gridTemplateColumns: `repeat(${Math.min(4, advantages.length)}, minmax(0, 1fr))` }}
        >
          {advantages.map((a, i) => (
            <div key={i} className="flex flex-col items-center text-center gap-1 px-1.5 py-3">
              <PreviewIcon name={a.icon} size={11} color={theme.secondaryColor} />
              {text(a.title) && <Eyebrow theme={theme} size={4.5} color={INK}>{a.title}</Eyebrow>}
              {text(a.text) && <p className="text-[5.5px] leading-[1.5]" style={{ color: MUTED }}>{a.text}</p>}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function ProduitPreview({ theme, page, products }) {
  const product = products[0] || {}
  const reassurance = (page.reassurance || []).filter((r) => text(r?.text))
  const price = formatPreviewPrice(previewPrice(product))
  return (
    <>
      <div className="px-4 py-4 grid grid-cols-2 gap-3">
        <div className="relative aspect-square overflow-hidden" style={{ background: TILE_BG }}>
          {product.imageUrl && <img alt="" src={product.imageUrl} className="absolute inset-0 w-full h-full object-cover" />}
        </div>
        <div className="min-w-0">
          <p className="text-[13px] leading-[1.1]" style={{ color: theme.primaryColor, fontFamily: stack(theme.fontHeadline), fontWeight: 300 }}>
            {product.nom || 'Coussin'}
          </p>
          {price && <p className="mt-1 text-[8px]" style={{ color: INK, letterSpacing: '0.08em' }}>{price}</p>}
          <div className="mt-2.5">
            <span
              className="flex items-center justify-center h-[17px]"
              style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, fontFamily: stack(theme.fontButton), fontSize: 6 }}
            >
              Ajouter au panier
            </span>
          </div>
          {reassurance.length > 0 && (
            <div className="mt-2 space-y-1">
              {reassurance.map((r, i) => (
                <div key={i} className="flex items-center gap-1 text-[5.5px]" style={{ color: MUTED }}>
                  <PreviewIcon name={r.icon} size={8} color={theme.secondaryColor} />
                  <span className="truncate">{r.text}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-2.5">
            {text(page.careText) && (
              <PreviewAccordion theme={theme} title="Entretien">
                <p className="line-clamp-3">{page.careText}</p>
              </PreviewAccordion>
            )}
            {(text(page.shippingText) || text(page.returnsText)) && (
              <PreviewAccordion theme={theme} title="Livraison & retours">
                {text(page.shippingText) && <p className="line-clamp-2">{page.shippingText}</p>}
                {text(page.returnsText) && <p className="line-clamp-3">{page.returnsText}</p>}
              </PreviewAccordion>
            )}
          </div>
        </div>
      </div>
      {(text(page.relatedEyebrow) || text(page.relatedTitle)) && (
        <div className="px-4 pt-2 pb-4 border-t" style={{ borderColor: LINE }}>
          {text(page.relatedEyebrow) && (
            <div className="mt-2 mb-1">
              <Eyebrow theme={theme} size={5}>{page.relatedEyebrow}</Eyebrow>
            </div>
          )}
          {text(page.relatedTitle) && (
            <p className="text-[12px] mb-2" style={{ color: theme.primaryColor, fontFamily: stack(theme.fontHeadline), fontWeight: 300 }}>
              {page.relatedTitle}
            </p>
          )}
          <div className="grid grid-cols-4 gap-2">
            {products.slice(1, 5).map((p) => (
              <div key={p.id} className="relative aspect-square overflow-hidden" style={{ background: TILE_BG }}>
                {p.imageUrl && <img alt="" src={p.imageUrl} className="absolute inset-0 w-full h-full object-cover" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function PanierPreview({ theme, page }) {
  return (
    <div className="px-4 py-5">
      <p className="text-[15px] mb-3" style={{ color: theme.primaryColor, fontFamily: stack(theme.fontHeadline), fontWeight: 300 }}>
        {text(page.title) || 'Votre panier'}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {/* Panier vide */}
        <div className="flex flex-col items-center text-center py-5 px-2 border" style={{ borderColor: LINE }}>
          <Eyebrow theme={theme} size={4.5}>Panier vide</Eyebrow>
          <span className="material-symbols-outlined mt-2" style={{ fontSize: 14, color: `${MUTED}99` }}>shopping_bag</span>
          {text(page.emptyTitle) && (
            <p className="mt-1.5 text-[9px] leading-tight" style={{ color: theme.primaryColor, fontFamily: stack(theme.fontHeadline), fontWeight: 300 }}>
              {page.emptyTitle}
            </p>
          )}
          {text(page.emptyText) && <p className="mt-1 text-[5.5px] leading-[1.5]" style={{ color: MUTED }}>{page.emptyText}</p>}
          {text(page.emptyCta) && (
            <div className="mt-2">
              <PreviewButton theme={theme}>{page.emptyCta}</PreviewButton>
            </div>
          )}
        </div>
        {/* Récapitulatif */}
        <div className="py-3 px-2.5" style={{ background: '#EFE8DD' }}>
          <Eyebrow theme={theme} size={4.5}>Récapitulatif</Eyebrow>
          <div className="mt-2 space-y-1 text-[6px]" style={{ color: MUTED }}>
            <div className="flex justify-between"><span>Sous-total</span><span>178 DT</span></div>
            <div className="flex justify-between"><span>Livraison</span><span>7 DT</span></div>
            <div className="flex justify-between pt-1 border-t" style={{ borderColor: LINE, color: INK }}>
              <span>Total</span><span>185 DT</span>
            </div>
          </div>
          <span
            className="mt-2 flex items-center justify-center h-[15px]"
            style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, fontFamily: stack(theme.fontButton), fontSize: 5.5 }}
          >
            Passer la commande
          </span>
          {text(page.note) && (
            <p className="mt-2 px-1.5 py-1 border text-[5.5px] leading-[1.5] text-center" style={{ borderColor: LINE, color: MUTED }}>
              {page.note}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function ConnexionPreview({ theme, page }) {
  const image = text(page.imageUrl) || '/auth-login-hero.png'
  const resolved = image.startsWith('/') && !image.startsWith('//') ? `${FRONTOFFICE_URL}${image}` : image
  return (
    <div className="grid grid-cols-2 min-h-[230px]">
      <div className="px-4 py-6 flex flex-col justify-center">
        <img alt="" src={WORDMARK} className="h-[9px] w-auto object-contain self-start mb-4" />
        <p className="text-[12px] mb-3" style={{ color: theme.primaryColor, fontFamily: stack(theme.fontHeadline), fontWeight: 300 }}>
          Connexion
        </p>
        {['Email', 'Mot de passe'].map((l) => (
          <div key={l} className="mb-2.5">
            <Eyebrow theme={theme} size={4.5}>{l}</Eyebrow>
            <div className="mt-1 h-px" style={{ background: LINE }} />
          </div>
        ))}
        <span
          className="mt-1 flex items-center justify-center h-[16px]"
          style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, fontFamily: stack(theme.fontButton), fontSize: 5.5 }}
        >
          Se connecter
        </span>
      </div>
      <div className="relative overflow-hidden" style={{ background: TILE_BG }}>
        <img alt="" src={resolved} className="absolute inset-0 w-full h-full object-cover" />
        {(text(page.cardTitle) || text(page.cardText)) && (
          <div className="absolute bottom-3 right-3 left-6 p-2" style={{ background: `${SURFACE}E6` }}>
            {text(page.cardTitle) && (
              <p className="text-[8px] mb-0.5" style={{ color: INK, fontFamily: stack(theme.fontHeadline) }}>{page.cardTitle}</p>
            )}
            {text(page.cardText) && <p className="text-[5.5px] leading-[1.5]" style={{ color: MUTED }}>{page.cardText}</p>}
          </div>
        )}
      </div>
    </div>
  )
}

/** Aperçu d'une page personnalisable — `page` : contenu en cours d'édition. */
export function FoPagePreview({ pageKey, page, url }) {
  const data = useFoPreviewData()
  const theme = { ...FO_PREVIEW_DEFAULTS, ...data.theme }
  const products = data.featuredProducts || []
  if (pageKey === 'connexion') {
    // Les pages de connexion n'ont ni en-tête ni pied de page.
    return (
      <div className="overflow-hidden border border-[#D6CCBC] shadow-sm" style={{ background: SURFACE, color: INK, fontFamily: stack(theme.fontBody) }}>
        <BrowserChrome url={url} />
        <ConnexionPreview theme={theme} page={page} />
      </div>
    )
  }
  return (
    <FoShopPreview theme={theme} url={url} footer>
      {pageKey === 'boutique' && <BoutiquePreview theme={theme} page={page} products={products} />}
      {pageKey === 'produit' && <ProduitPreview theme={theme} page={page} products={products} />}
      {pageKey === 'panier' && <PanierPreview theme={theme} page={page} />}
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
  const sidebar = settings.sidebarColor || settings.primaryColor || '#803407'
  const button = settings.buttonColor || settings.primaryColor || '#803407'
  const badge = settings.badgeColor || '#646428'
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
