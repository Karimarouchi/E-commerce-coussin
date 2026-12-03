import { createContext, useContext, useEffect, useState } from 'react'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

const DEFAULTS = {
  brandName: '',
  slogan: '',
  logoMain: '',
  logoLight: '',
  logoNavbar: '',
  favicon: '',
  instagram: '',
  facebook: '',
  linkedin: '',
  whatsapp: '',
  phone: '',
  email: '',
  primaryColor: '',
  secondaryColor: '',
  buttonColor: '',
  buttonHoverColor: '',
  buttonTextColor: '',
  badgeColor: '',
  fontPrimary: '',
  fontSecondary: '',
  fontButton: '',
  fontBadge: '',
  borderRadius: 0,
  animations: true,
  logoScale: 100,
  logoAlign: 'left',
}

function sameHex(value, expected) {
  return String(value || '').trim().toUpperCase() === expected
}

/** Maloo brand defaults — used when the Apparence settings leave a field empty. */
export const MALOO = {
  brandName: 'Maloo',
  slogan: 'Furniture & Décor',
  logoDark: '/brand/maloo-logo-midnight.png',
  logoLight: '/brand/maloo-logo-creme.png',
  wordmarkDark: '/brand/maloo-wordmark-midnight.png',
  wordmarkLight: '/brand/maloo-wordmark-creme.png',
  lockupRust: '/brand/maloo-lockup-rust.png',
  markRust: '/brand/maloo-mark-rust.png',
  markCreme: '/brand/maloo-mark-creme.png',
  favicon: '/brand/favicon-32.png',
  primaryColor: '#141414',
  secondaryColor: '#935727',
  buttonColor: '#935727',
  buttonHoverColor: '#803407',
  buttonTextColor: '#F7F3EC',
  badgeColor: '#646428',
  fontPrimary: 'Sackers Gothic',
  fontSecondary: 'Jost',
  fontLabel: 'Sackers Gothic',
}

function sanitizeFoAppearance(data) {
  const next = { ...data }
  const leaked = sameHex(next.primaryColor, '#004D40') || sameHex(next.buttonColor, '#004D40')
  if (!leaked) return next
  next.primaryColor = MALOO.primaryColor
  next.secondaryColor = MALOO.secondaryColor
  next.buttonColor = MALOO.buttonColor
  next.buttonHoverColor = MALOO.buttonHoverColor
  next.buttonTextColor = MALOO.buttonTextColor
  next.badgeColor = MALOO.badgeColor
  if (!next.fontPrimary || ['Public Sans', 'Playfair Display'].includes(next.fontPrimary)) {
    next.fontPrimary = MALOO.fontPrimary
  }
  if (!next.fontSecondary || ['Public Sans', 'Montserrat', 'Poppins'].includes(next.fontSecondary)) {
    next.fontSecondary = MALOO.fontSecondary
  }
  if (!next.fontButton || next.fontButton === 'Public Sans') next.fontButton = MALOO.fontLabel
  if (!next.fontBadge || next.fontBadge === 'Public Sans') next.fontBadge = MALOO.fontLabel
  if (Number(next.borderRadius) === 12) next.borderRadius = 0
  return next
}

const AppearanceContext = createContext({ ...DEFAULTS, loaded: false })

const GOOGLE_FONTS = new Set([
  'Public Sans',
  'Inter',
  'Poppins',
  'Montserrat',
  'DM Sans',
  'Space Grotesk',
  'Outfit',
  'Plus Jakarta Sans',
  'Playfair Display',
  'EB Garamond',
  'Manrope',
  'Cormorant Garamond',
  'Jost',
])

function hexToRgb(hex) {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex)) return null
  const h = hex.replace('#', '')
  return `${parseInt(h.slice(0, 2), 16)} ${parseInt(h.slice(2, 4), 16)} ${parseInt(h.slice(4, 6), 16)}`
}

function darkenHex(hex, factor = 0.18) {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex)) return hex
  const h = hex.replace('#', '')
  const n = (i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - factor))
  const toHex = (v) => v.toString(16).padStart(2, '0')
  return `#${toHex(n(0))}${toHex(n(2))}${toHex(n(4))}`
}

function setRgbVar(name, hex) {
  const rgb = hexToRgb(hex)
  if (!rgb) return
  document.documentElement.style.setProperty(name, rgb)
}

function applyFavicon(href) {
  if (!href) return
  let link = document.querySelector("link[rel='icon']")
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.type = href.startsWith('data:image/png') || /\.png(\?|$)/i.test(href)
    ? 'image/png'
    : href.startsWith('data:image/svg')
      ? 'image/svg+xml'
      : 'image/x-icon'
  link.href = href

  let apple = document.querySelector("link[rel='apple-touch-icon']")
  if (!apple) {
    apple = document.createElement('link')
    apple.rel = 'apple-touch-icon'
    document.head.appendChild(apple)
  }
  apple.href = href
}

function loadGoogleFonts(fontNames) {
  const unique = [...new Set(fontNames.filter((f) => f && GOOGLE_FONTS.has(f)))]
  if (!unique.length) return
  let link = document.getElementById('fo-google-fonts')
  if (!link) {
    link = document.createElement('link')
    link.id = 'fo-google-fonts'
    link.rel = 'stylesheet'
    document.head.appendChild(link)
  }
  const families = unique
    .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400`)
    .join('&')
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`
}

export function applyFoTheme(data) {
  if (!data) return

  const primary = data.primaryColor || MALOO.primaryColor
  const secondary = data.secondaryColor || MALOO.secondaryColor
  const button = data.buttonColor || MALOO.buttonColor
  const buttonHover = data.buttonHoverColor || darkenHex(button)
  const buttonText = data.buttonTextColor || MALOO.buttonTextColor
  const badge = data.badgeColor || MALOO.badgeColor
  const primaryContainer = data.buttonColor || MALOO.buttonColor

  setRgbVar('--fo-primary', primary)
  setRgbVar('--fo-primary-container', primaryContainer)
  setRgbVar('--fo-on-primary', buttonText)
  setRgbVar('--fo-secondary', secondary)
  setRgbVar('--fo-badge', badge)
  setRgbVar('--fo-btn', button)
  setRgbVar('--fo-btn-hover', buttonHover)
  setRgbVar('--fo-btn-text', buttonText)

  const headline = data.fontPrimary || MALOO.fontPrimary
  const body = data.fontSecondary || MALOO.fontSecondary
  const buttonFont = data.fontButton || MALOO.fontLabel
  const badgeFont = data.fontBadge || MALOO.fontLabel
  const stack = (font) => `'${font}', 'Jost', system-ui, sans-serif`

  document.documentElement.style.setProperty('--fo-font-headline', stack(headline))
  document.documentElement.style.setProperty('--fo-font-body', stack(body))
  document.documentElement.style.setProperty('--fo-font-button', stack(buttonFont))
  document.documentElement.style.setProperty('--fo-font-badge', stack(badgeFont))

  const radius = data.borderRadius ?? 0
  document.documentElement.style.setProperty('--fo-radius', `${radius}px`)

  if (data.animations === false) {
    document.documentElement.setAttribute('data-fo-animations', 'off')
  } else {
    document.documentElement.removeAttribute('data-fo-animations')
  }

  loadGoogleFonts([headline, body, buttonFont, badgeFont])
  applyFavicon(data.favicon || MALOO.favicon)

  const brand = data.brandName || MALOO.brandName
  const slogan = data.slogan || MALOO.slogan
  document.title = `${brand} — ${slogan}`
}

const SHARED_FIELDS = ['brandName', 'slogan', 'instagram', 'facebook', 'linkedin', 'whatsapp', 'phone', 'email', 'domain']

export function AppearanceProvider({ children }) {
  const [appearance, setAppearance] = useState({ ...DEFAULTS, loaded: false })

  useEffect(() => {
    Promise.all([
      fetch(`${BASE_URL}/public/appearance/frontoffice`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${BASE_URL}/public/appearance/backoffice`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([fo, bo]) => {
      const merged = sanitizeFoAppearance({ ...DEFAULTS, ...(fo || {}) })
      if (!merged.brandName) merged.brandName = MALOO.brandName
      if (!merged.slogan) merged.slogan = MALOO.slogan
      if (bo) {
        for (const field of SHARED_FIELDS) {
          if (!merged[field] && bo[field]) merged[field] = bo[field]
        }
      }
      merged.loaded = true
      applyFoTheme(merged)
      setAppearance(merged)
    })
  }, [])

  return (
    <AppearanceContext.Provider value={appearance}>
      {children}
    </AppearanceContext.Provider>
  )
}

export const useFoAppearance = () => useContext(AppearanceContext)
