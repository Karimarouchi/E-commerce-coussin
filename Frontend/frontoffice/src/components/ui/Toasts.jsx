import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'

/*
 * Notifications Maloo — monochrome (encre / ivoire), sans couleur de marque :
 * elles restent lisibles et sobres quel que soit le thème choisi dans Apparence.
 * Style : index.css → « Notifications ». Conteneur : App.jsx.
 */

const ICONS = { success: 'check', error: 'priority_high', warning: 'priority_high', info: 'info_i' }

/** Icône fine dans un cercle, selon le type (rien pour un toast neutre). */
export function ToastIcon({ type }) {
  const name = ICONS[type]
  if (!name) return null
  return (
    <span className="maloo-toast-icon" aria-hidden="true">
      <span className="material-symbols-outlined">{name}</span>
    </span>
  )
}

export function ToastClose({ closeToast }) {
  return (
    <button type="button" onClick={closeToast} className="maloo-toast-close" aria-label="Fermer la notification">
      <span className="material-symbols-outlined">close</span>
    </button>
  )
}

function ProductToast({ eyebrow, product, image, detail, linkTo, linkLabel, closeToast }) {
  return (
    <div className="flex items-center gap-4">
      {image && <img src={image} alt="" className="w-14 h-14 object-cover shrink-0 bg-white/10" />}
      <div className="min-w-0 flex-1">
        <p className="maloo-toast-eyebrow">{eyebrow}</p>
        <p className="maloo-toast-title">{product?.nom}</p>
        {detail && <p className="maloo-toast-detail">{detail}</p>}
        {linkTo && (
          <Link to={linkTo} onClick={closeToast} className="maloo-toast-link">
            {linkLabel}
            <span className="material-symbols-outlined">arrow_forward</span>
          </Link>
        )}
      </div>
    </div>
  )
}

/** « Ajouté au panier » + vignette + lien vers le panier. */
export function notifyCart(product, { image, detail } = {}) {
  toast(
    (props) => (
      <ProductToast
        {...props}
        eyebrow="Ajouté au panier"
        product={product}
        image={image}
        detail={detail}
        linkTo="/panier"
        linkLabel="Voir le panier"
      />
    ),
    { icon: false, toastId: `cart-${product?.id}-${detail || ''}` },
  )
}

/** Ajout / retrait des favoris. */
export function notifyFavorite(product, added, { image } = {}) {
  toast(
    (props) => (
      <ProductToast
        {...props}
        eyebrow={added ? 'Ajouté aux favoris' : 'Retiré des favoris'}
        product={product}
        image={added ? image : null}
        linkTo={added ? '/favoris' : null}
        linkLabel="Voir les favoris"
      />
    ),
    { icon: false, toastId: `fav-${product?.id}`, autoClose: 2600 },
  )
}
