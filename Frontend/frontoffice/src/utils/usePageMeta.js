import { useEffect } from 'react'
import { MALOO, useFoAppearance } from '../context/AppearanceContext'

/*
 * SEO d'une page : titre de l'onglet, meta description et balises Open Graph.
 * Les valeurs d'origine (index.html, titre du site) sont remises en quittant la page.
 * L'effet se rejoue quand l'apparence finit de charger, car celle-ci réécrit document.title.
 */

const SITE_DESCRIPTION =
  typeof document !== 'undefined'
    ? document.querySelector('meta[name="description"]')?.getAttribute('content') || ''
    : ''

function upsertMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function removeMeta(attr, key) {
  document.head.querySelector(`meta[${attr}="${key}"]`)?.remove()
}

/** Coupe proprement un texte pour une meta description (~160 signes). */
export function metaExcerpt(text, max = 160) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}

export default function usePageMeta({ title, description, image } = {}) {
  const { loaded, brandName, slogan } = useFoAppearance()

  useEffect(() => {
    if (!title) return undefined
    const desc = metaExcerpt(description)

    document.title = title
    if (desc) upsertMeta('name', 'description', desc)
    upsertMeta('property', 'og:title', title)
    if (desc) upsertMeta('property', 'og:description', desc)
    if (image) upsertMeta('property', 'og:image', image)

    return () => {
      document.title = `${brandName || MALOO.brandName} — ${slogan || MALOO.slogan}`
      if (SITE_DESCRIPTION) upsertMeta('name', 'description', SITE_DESCRIPTION)
      removeMeta('property', 'og:title')
      removeMeta('property', 'og:description')
      removeMeta('property', 'og:image')
    }
  }, [title, description, image, loaded, brandName, slogan])
}
