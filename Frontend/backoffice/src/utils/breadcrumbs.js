const singleTitles = {
  '/dashboard':       'Tableau de bord',
  '/produits':        'Produits',
  '/commandes':       'Commandes',
  '/clients':         'Clients',
  '/analyses':        'Analyses',
  '/apparence':       'Apparence',
  '/collections':     'Collections',
  '/promotions':      'Promotions',
  '/email-marketing': 'Email Marketing',
  '/roles':           'Rôles & Permissions',
  '/retours':         'Gestion des Retours',
  '/compte':          'Réglages Système',
  '/categories':      'Catégories',
  '/bannieres':       'Bannières',
  '/tva-livraison':   'TVA & Livraison',
  '/avis':            'Gestion des avis',
}

/**
 * Fil d'Ariane de la page courante.
 * Retourne [{ label, path }] — `path` non nul = lien cliquable.
 */
export function getBreadcrumbs(pathname) {
  if (pathname === '/collections/nouveau') {
    return [
      { label: 'Collections', path: '/collections' },
      { label: 'Ajouter Collection', path: null },
    ]
  }
  if (pathname.match(/^\/collections\/\d+$/)) {
    return [
      { label: 'Collections', path: '/collections' },
      { label: 'Gérer Collection', path: null },
    ]
  }
  if (pathname === '/clients/nouveau') {
    return [
      { label: 'Clients', path: '/clients' },
      { label: 'Ajouter un compte', path: null },
    ]
  }
  if (pathname.match(/^\/clients\/\d+$/)) {
    return [
      { label: 'Clients', path: '/clients' },
      { label: 'Détail Client', path: null },
    ]
  }
  if (pathname.startsWith('/produits/edit/')) {
    return [
      { label: 'Produits', path: '/produits' },
      { label: 'Modifier Produit', path: null },
    ]
  }
  if (pathname === '/produits/nouveau') {
    return [
      { label: 'Produits', path: '/produits' },
      { label: 'Ajouter Produit', path: null },
    ]
  }
  if (pathname === '/retours/historique') {
    return [
      { label: 'Gestion des Retours', path: '/retours' },
      { label: 'Historique Remboursements', path: null },
    ]
  }
  if (pathname === '/categories/nouveau') {
    return [
      { label: 'Catégories', path: '/categories' },
      { label: 'Ajouter Catégorie', path: null },
    ]
  }
  if (pathname.match(/^\/categories\/edit\/\d+$/)) {
    return [
      { label: 'Catégories', path: '/categories' },
      { label: 'Modifier Catégorie', path: null },
    ]
  }
  if (pathname.match(/^\/commandes\/\d+$/)) {
    return [
      { label: 'Commandes', path: '/commandes' },
      { label: 'Détail Commande', path: null },
    ]
  }
  if (pathname === '/bannieres/nouveau') {
    return [
      { label: 'Bannières', path: '/bannieres' },
      { label: 'Ajouter Bannière', path: null },
    ]
  }
  if (pathname.match(/^\/bannieres\/edit\/\d+$/)) {
    return [
      { label: 'Bannières', path: '/bannieres' },
      { label: 'Modifier Bannière', path: null },
    ]
  }
  return [{ label: singleTitles[pathname] || 'Back Office', path: null }]
}
