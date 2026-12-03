/**
 * Textes par défaut des pages personnalisables (Apparence → Pages du back-office).
 * Une valeur enregistrée remplace la valeur par défaut ; un texte laissé vide masque l'élément.
 *
 * ⚠ Copie identique dans Frontend/frontoffice/src/content/pageDefaults.js — modifier les deux.
 */
export const PAGE_DEFAULTS = {
  accueil: {
    productsColumns: 3,
    showCategories: false,
    categoriesEyebrow: 'Nos univers',
    categoriesTitle: '',
    /** Ordre d'affichage. Vide → catégories cochées « Accueil » dans Catégories. */
    categoryIds: [],
  },
  boutique: {
    eyebrow: 'Boutique',
    title: 'Boutique',
    intro: '',
    imageUrl: '',
    showAdvantages: true,
    advantages: [
      { icon: 'local_shipping', title: 'Livraison soignée', text: 'Partout en Tunisie, en 1 à 5 jours.' },
      { icon: 'payments', title: 'Paiement flexible', text: 'Par carte ou à la livraison.' },
      { icon: 'autorenew', title: 'Retours 14 jours', text: 'Un coussin intact, un retour simple.' },
      { icon: 'chat', title: 'Conseil', text: 'Nous vous aidons à composer votre canapé.' },
    ],
  },
  produit: {
    reassurance: [
      { icon: 'local_shipping', text: 'Livraison partout en Tunisie' },
      { icon: 'autorenew', text: 'Retours sous 14 jours' },
      { icon: 'payments', text: 'Paiement à la livraison' },
    ],
    careText:
      'Aérez régulièrement le coussin et tapotez-le pour lui redonner du volume. Évitez une exposition prolongée au soleil direct pour préserver la couleur de la toile.',
    shippingText: 'Expédition sous 24 à 48 h, livraison partout en Tunisie en 1 à 5 jours ouvrés.',
    returnsText:
      'Vous disposez de 14 jours pour nous retourner un coussin intact, dans son emballage d’origine. Paiement par carte ou en espèces à la livraison.',
    relatedEyebrow: 'À associer',
    relatedTitle: 'Vous aimerez aussi',
  },
  panier: {
    title: 'Votre panier',
    emptyTitle: 'Votre panier est vide',
    emptyText: 'Nos coussins attendent de trouver leur place chez vous.',
    emptyCta: 'Découvrir la boutique',
    emptyCtaLink: '/produits',
    note: '',
  },
  connexion: {
    imageUrl: '/auth-login-hero.png',
    cardTitle: 'L’élégance tactile.',
    cardText: 'Découvrez notre nouvelle collection de housses en lin lavé et teintures naturelles.',
  },
}

/** Valeurs par défaut + valeurs enregistrées (null/undefined → défaut). */
export function mergePage(key, saved) {
  const base = PAGE_DEFAULTS[key] || {}
  const out = { ...base }
  if (saved && typeof saved === 'object') {
    Object.entries(saved).forEach(([field, value]) => {
      if (value === null || value === undefined) return
      if (Array.isArray(base[field]) && !Array.isArray(value)) return
      out[field] = value
    })
  }
  return out
}
