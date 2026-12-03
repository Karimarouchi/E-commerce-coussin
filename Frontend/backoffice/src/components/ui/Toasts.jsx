/*
 * Notifications du back-office : encre & ivoire, neutres — lisibles avec
 * n'importe quelle couleur de marque, en mode clair comme en mode sombre.
 * Style : index.css → « Notifications ». Conteneur : App.jsx.
 */

const ICONS = { success: 'check', error: 'priority_high', warning: 'priority_high', info: 'info_i' }

export function ToastIcon({ type }) {
  const name = ICONS[type]
  if (!name) return null
  return (
    <span className="bo-toast-icon" aria-hidden="true">
      <span className="material-symbols-outlined">{name}</span>
    </span>
  )
}

export function ToastClose({ closeToast }) {
  return (
    <button type="button" onClick={closeToast} className="bo-toast-close" aria-label="Fermer la notification">
      <span className="material-symbols-outlined">close</span>
    </button>
  )
}
