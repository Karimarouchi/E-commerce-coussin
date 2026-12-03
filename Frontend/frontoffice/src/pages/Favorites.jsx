import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ProductTile from '../components/product/ProductTile'
import { useWishlist } from '../context/WishlistContext'

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

/** Favoris du visiteur, rafraîchis avec le catalogue (prix, stock, images à jour). */
export default function Favorites() {
  const { items } = useWishlist()
  const [catalog, setCatalog] = useState(null)

  useEffect(() => {
    fetch(`${API}/public/products`)
      .then((r) => (r.ok ? r.json() : []))
      .then((json) => setCatalog(Array.isArray(json) ? json : json?.data || []))
      .catch(() => setCatalog([]))
  }, [])

  // Produit retiré du catalogue : on garde la copie enregistrée plutôt que de le faire disparaître sans prévenir.
  const products = items.map((saved) => catalog?.find((p) => String(p.id) === String(saved.id)) || saved)

  return (
    <main className="bg-surface text-on-surface">
      <section className="border-b border-outline-variant/70">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-20 py-14 lg:py-20">
          <span className="maloo-eyebrow mb-5">Votre sélection</span>
          <h1 className="maloo-display text-[44px] leading-[1] lg:text-[64px]">Favoris</h1>
          {products.length > 0 && (
            <p className="mt-6 text-on-surface-variant">
              {products.length} {products.length > 1 ? 'pièces gardées' : 'pièce gardée'} pour plus tard.
            </p>
          )}
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-6 lg:px-20 py-14 lg:py-16">
        {products.length ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 lg:gap-x-[22px] gap-y-12">
            {products.map((p) => (
              <ProductTile key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-16 lg:py-24">
            <span className="material-symbols-outlined text-on-surface-variant/60 mb-8" style={{ fontSize: 44 }}>
              favorite
            </span>
            <p className="maloo-display text-[26px] lg:text-[32px] mb-4">Aucun favori pour le moment</p>
            <p className="maloo-lede max-w-[420px] mb-10">
              Touchez le cœur d’un coussin pour le garder ici et le retrouver plus tard.
            </p>
            <Link to="/produits" className="maloo-btn">
              Découvrir la boutique
              <span className="material-symbols-outlined">arrow_forward</span>
            </Link>
          </div>
        )}
      </div>
    </main>
  )
}
