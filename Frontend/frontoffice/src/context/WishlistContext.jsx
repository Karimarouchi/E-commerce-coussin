import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

/*
 * Favoris — enregistrés dans le navigateur, par compte (comme le panier) :
 * clé « wishlist_<email> », ou « wishlist_guest » pour un visiteur.
 * On garde une copie du produit pour afficher la liste même hors ligne ;
 * la page Favoris la rafraîchit avec les données du catalogue.
 */

const WishlistContext = createContext({ items: [], has: () => false, toggle: () => false, remove: () => {}, count: 0 })

function storageKey() {
  try {
    const user = JSON.parse(localStorage.getItem('user'))
    return `wishlist_${user?.email || 'guest'}`
  } catch {
    return 'wishlist_guest'
  }
}

function read(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(list) ? list.filter((p) => p && p.id != null) : []
  } catch {
    return []
  }
}

/** Ce qu'il faut pour afficher une carte produit — sans les champs lourds. */
function snapshot(p) {
  const {
    id, slug, nom, imageUrl, images, colorImages, salePrice, promoPrice, promoActive,
    variants, matiere, categoryNom, stock, stockStatus,
  } = p
  return {
    id, slug, nom, imageUrl, images, colorImages, salePrice, promoPrice, promoActive,
    variants, matiere, categoryNom, stock, stockStatus,
  }
}

export function WishlistProvider({ children }) {
  const [key, setKey] = useState(storageKey)
  const [items, setItems] = useState(() => read(storageKey()))

  // Connexion / déconnexion (autre onglet ou même onglet) : on recharge la bonne liste.
  useEffect(() => {
    const sync = () => {
      const next = storageKey()
      setKey(next)
      setItems(read(next))
    }
    window.addEventListener('storage', sync)
    window.addEventListener('focus', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('focus', sync)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(items))
    } catch {
      /* stockage plein ou désactivé : les favoris restent en mémoire */
    }
  }, [key, items])

  const has = useCallback((id) => items.some((p) => String(p.id) === String(id)), [items])

  /** Ajoute ou retire ; renvoie true si le produit est maintenant en favori. */
  const toggle = useCallback(
    (product) => {
      if (!product || product.id == null) return false
      const present = items.some((p) => String(p.id) === String(product.id))
      setItems((prev) =>
        present ? prev.filter((p) => String(p.id) !== String(product.id)) : [snapshot(product), ...prev],
      )
      return !present
    },
    [items],
  )

  const remove = useCallback((id) => setItems((prev) => prev.filter((p) => String(p.id) !== String(id))), [])

  const value = useMemo(() => ({ items, has, toggle, remove, count: items.length }), [items, has, toggle, remove])
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export const useWishlist = () => useContext(WishlistContext)
