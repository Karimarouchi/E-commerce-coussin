import { useLocation, useNavigate } from 'react-router-dom'
import { getBreadcrumbs } from '../../utils/breadcrumbs'

/**
 * PageHeader — titre (fil d'Ariane) + barre d'actions de la page.
 * Le Back Office n'a pas de barre de navigation supérieure : le titre
 * de la page est rendu ici, dans le flux du contenu.
 *
 * Props:
 *   children {ReactNode} — boutons d'action alignés à droite
 *   title    {string}    — remplace le titre déduit de l'URL
 *   subtitle {string}    — ligne descriptive sous le titre
 */
export default function PageHeader({ children, title, subtitle }) {
  const location = useLocation()
  const navigate = useNavigate()
  const crumbs = title ? [{ label: title, path: null }] : getBreadcrumbs(location.pathname)

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <nav className="flex items-center gap-2 min-w-0">
          {crumbs.map((crumb, i) => {
            const isLast = i === crumbs.length - 1
            return (
              <span key={crumb.label} className="flex items-center gap-2 min-w-0">
                {i > 0 && <span className="text-slate-300 font-bold text-xl select-none">/</span>}
                {crumb.path && !isLast ? (
                  <button
                    onClick={() => navigate(crumb.path)}
                    className="text-xl font-bold text-slate-400 hover:text-slate-700 transition-colors font-body"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span className="text-xl font-bold text-slate-800 font-body truncate">{crumb.label}</span>
                )}
              </span>
            )
          })}
        </nav>
        {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </div>
  )
}

/**
 * PageHeader.SecondaryBtn — bouton secondaire standard (Retour, navigation…)
 */
PageHeader.SecondaryBtn = function SecondaryBtn({ icon, onClick, children, type = 'button', disabled }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="px-4 py-2.5 bg-slate-100 text-slate-700 font-semibold rounded-xl text-sm flex items-center gap-2 hover:bg-slate-200 transition-all border border-slate-200 font-button disabled:opacity-50"
    >
      {icon && <span className="material-symbols-outlined text-lg">{icon}</span>}
      {children}
    </button>
  )
}

/**
 * PageHeader.PrimaryBtn — bouton primaire standard (Ajouter / Nouveau…)
 */
PageHeader.PrimaryBtn = function PrimaryBtn({ icon, onClick, children, type = 'button', disabled }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="px-6 py-2.5 bg-btn text-white font-bold rounded-xl text-sm flex items-center gap-2 shadow-lg shadow-btn/20 hover:bg-btn-dark transition-all font-button disabled:opacity-50"
    >
      {icon && <span className="material-symbols-outlined text-lg">{icon}</span>}
      {children}
    </button>
  )
}

/**
 * PageHeader.DangerBtn — bouton destructif (Supprimer…)
 */
PageHeader.DangerBtn = function DangerBtn({ icon, onClick, children, type = 'button', disabled }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="px-4 py-2.5 border border-red-200 text-red-600 font-semibold rounded-xl text-sm flex items-center gap-2 hover:bg-red-50 transition-all font-button disabled:opacity-50"
    >
      {icon && <span className="material-symbols-outlined text-lg">{icon}</span>}
      {children}
    </button>
  )
}
