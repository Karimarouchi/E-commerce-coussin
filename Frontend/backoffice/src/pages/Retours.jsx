import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import KpiCard from '../components/ui/KpiCard'
import PageHeader from '../components/ui/PageHeader'
import CustomSelect from '../components/ui/CustomSelect'
import apiClient from '../api/apiClient'
import ImageLightbox from '../components/ui/ImageLightbox'
import { pageContentApi } from '../api/pageContentApi'

const STATUS_LABELS = {
  EN_ATTENTE: 'En attente',
  INSPECTE: 'Inspectée',
  REMBOURSE: 'Remboursée',
  FERME: 'Fermée',
}

const STATUS_BG = {
  EN_ATTENTE: 'bg-amber-100 text-amber-700',
  INSPECTE: 'bg-blue-100 text-blue-700',
  REMBOURSE: 'bg-badge/10 text-badge',
  FERME: 'bg-slate-100 text-slate-600',
}

const statusOptions = ['Tous les Statuts', 'EN_ATTENTE', 'INSPECTE', 'REMBOURSE', 'FERME']
const raisonOptions = [
  'Toutes les raisons',
  'Taille incorrecte',
  'Produit defectueux',
  'Non conforme a la description',
  'Produit endommage a la reception',
  'Erreur de commande',
  'Autre',
]

const modeOptions = ['Avoir boutique', 'Carte cadeau', 'Mode original', 'Virement bancaire']
const eligibiliteOptions = ['Neufs avec etiquettes', 'Neufs sans etiquettes', 'Occasion acceptable', 'Tout etat']
const fraisOptions = ['Gratuit (Tunisie)', 'A la charge du client', 'Forfait 5 DT', 'Selon transporteur']

function getInitials(name) {
  if (!name) return '??'
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
}

function formatDate(iso) {
  if (!iso) return '\u2014'
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }) +
    ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

/** Les images à inspecter : preuves du client, puis la photo catalogue pour comparer. */
function evidenceImages(r) {
  if (!r) return []
  return [
    r.photo1 && { src: r.photo1, label: 'Preuve 1 — photo du client' },
    r.photo2 && { src: r.photo2, label: 'Preuve 2 — photo du client' },
    r.productImage && { src: r.productImage, label: 'Produit — photo catalogue', reference: true },
  ].filter(Boolean)
}

/** Vignette cliquable qui ouvre la visionneuse. */
function EvidenceThumb({ image, onOpen, className = 'w-16 h-16' }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      title={`Agrandir : ${image.label}`}
      className={`group relative ${className} rounded-lg overflow-hidden border border-slate-200 flex-shrink-0 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-badge`}
    >
      <img src={image.src} alt={image.label} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
      <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
        <span className="material-symbols-outlined text-white text-xl opacity-0 group-hover:opacity-100 transition-opacity">zoom_in</span>
      </span>
    </button>
  )
}

function EmptyThumb({ className = 'w-16 h-16' }) {
  return (
    <span className={`${className} rounded-lg border border-dashed border-slate-200 flex items-center justify-center flex-shrink-0`} title="Aucune photo fournie">
      <span className="material-symbols-outlined text-slate-300 text-lg">hide_image</span>
    </span>
  )
}

const REFUND_METHODS = [
  {
    key: 'AVOIR', label: 'Avoir boutique', icon: 'account_balance_wallet', auto: true,
    hint: 'Crédité immédiatement sur le compte du client, utilisable dès sa prochaine commande.',
  },
  {
    key: 'CARTE_CADEAU', label: 'Carte cadeau', icon: 'redeem', auto: true,
    hint: 'Une carte cadeau (code unique, valable 12 mois) est créée au nom du client et apparaît dans son profil.',
  },
  {
    key: 'MODE_ORIGINAL', label: 'Mode original', icon: 'payments', auto: false,
    hint: 'À rembourser vous-même (espèces, carte…). Le retour est seulement marqué comme remboursé.',
  },
  {
    key: 'VIREMENT', label: 'Virement bancaire', icon: 'account_balance', auto: false,
    hint: 'À effectuer depuis votre banque. Le retour est seulement marqué comme remboursé.',
  },
]
const methodByLabel = (label) => REFUND_METHODS.find((m) => m.label === label || m.key === label) || REFUND_METHODS[2]

/** Choix du mode et du montant avant de rembourser. */
function RefundDialog({ request, defaultMethod, busy, onCancel, onConfirm }) {
  const max = Number(request.amount || 0)
  const [method, setMethod] = useState(methodByLabel(defaultMethod).key)
  const [amount, setAmount] = useState(max.toFixed(2))
  const value = Number(String(amount).replace(',', '.'))
  const invalid = !(value > 0) || value > max + 0.0005
  const current = REFUND_METHODS.find((m) => m.key === method)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel, busy])

  return createPortal(
    <div className="fixed inset-0 z-[8500] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Rembourser le retour">
      <div className="absolute inset-0 bg-slate-900/50" onClick={() => !busy && onCancel()} />
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Rembourser</p>
          <h3 className="font-bold text-slate-800">{request.productName}</h3>
          <p className="text-xs text-slate-400">{request.customerName} · {request.reference}</p>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">Mode de remboursement</p>
            <div className="grid grid-cols-2 gap-2">
              {REFUND_METHODS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMethod(m.key)}
                  className={`text-left p-3 rounded-xl border transition ${method === m.key ? 'border-badge bg-badge/5 ring-1 ring-badge' : 'border-slate-200 hover:border-slate-300'}`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`material-symbols-outlined text-[20px] ${method === m.key ? 'text-badge' : 'text-slate-400'}`}>{m.icon}</span>
                    <span className="text-sm font-semibold text-slate-700">{m.label}</span>
                  </span>
                  <span className={`mt-1 block text-[10px] font-semibold uppercase tracking-wider ${m.auto ? 'text-badge' : 'text-slate-400'}`}>
                    {m.auto ? 'Automatique' : 'Manuel'}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500 leading-relaxed flex gap-2">
              <span className="material-symbols-outlined text-base text-slate-400">info</span>
              {current?.hint}
            </p>
          </div>

          <div>
            <label className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2 block" htmlFor="refund-amount">Montant</label>
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <input
                  id="refund-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  max={max}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={`w-full border rounded-lg p-2.5 pr-12 text-sm font-semibold ${invalid ? 'border-red-300' : 'border-slate-200'}`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">DT</span>
              </div>
              <button type="button" onClick={() => setAmount(max.toFixed(2))} className="text-xs font-semibold text-badge hover:underline whitespace-nowrap">
                Totalité ({max.toFixed(2)} DT)
              </button>
            </div>
            {invalid && <p className="mt-1 text-xs text-red-500">Entre 0 et {max.toFixed(2)} DT (montant de l'article).</p>}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex gap-2 justify-end">
          <button disabled={busy} onClick={onCancel} className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50">
            Annuler
          </button>
          <button
            disabled={busy || invalid}
            onClick={() => onConfirm({ refundMethod: method, refundAmount: Math.round(value * 1000) / 1000 })}
            className="px-5 py-2.5 rounded-xl bg-badge text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 flex items-center gap-2"
          >
            {busy && <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>}
            Rembourser {invalid ? '' : `${value.toFixed(2)} DT`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Ce qui a été fait au remboursement (mode, montant, code de carte). */
function RefundSummary({ request }) {
  const m = REFUND_METHODS.find((x) => x.key === request.refundMethod)
  const copy = () => {
    navigator.clipboard?.writeText(request.refundReference).then(() => toast.success('Code copié')).catch(() => {})
  }
  return (
    <div className="rounded-xl bg-green-50 text-green-800 p-3 text-sm">
      <p className="font-semibold flex items-center gap-1.5">
        <span className="material-symbols-outlined text-base">check_circle</span>
        Remboursé {request.refundAmount != null ? `${Number(request.refundAmount).toFixed(2)} DT` : ''}
        {m ? ` · ${m.label}` : ''}
      </p>
      {request.refundMethod === 'CARTE_CADEAU' && request.refundReference && (
        <button type="button" onClick={copy} className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-xs bg-white/70 px-2 py-1 rounded-md hover:bg-white" title="Copier le code">
          {request.refundReference}
          <span className="material-symbols-outlined text-sm">content_copy</span>
        </button>
      )}
      {request.refundMethod === 'AVOIR' && <p className="text-xs mt-1 text-green-700">Crédité sur l'avoir du client.</p>}
      {m && !m.auto && <p className="text-xs mt-1 text-green-700">Paiement effectué hors du site.</p>}
      {request.refundedAt && <p className="text-[11px] mt-1 text-green-700/70">{formatDateTime(request.refundedAt)}</p>}
    </div>
  )
}

/** Boutons d'action selon le statut — partagés entre le panneau et la vue complète. */
function ReturnActions({ request, onChange, onRefund, busy }) {
  const btn = 'flex-1 py-2.5 rounded-xl font-medium text-sm transition disabled:opacity-50 disabled:pointer-events-none'
  if (request.status === 'REMBOURSE') return <RefundSummary request={request} />
  if (request.status === 'FERME') {
    return (
      <div className="text-center py-3 bg-slate-50 rounded-xl text-slate-500 font-medium text-sm">
        <span className="material-symbols-outlined align-middle mr-1 text-base">block</span> Demande fermée
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <button disabled={busy} onClick={() => onChange(request.id, 'FERME')}
          className={`${btn} border border-slate-200 text-slate-600 hover:bg-slate-50`}>
          Rejeter
        </button>
        {request.status === 'EN_ATTENTE' ? (
          <button disabled={busy} onClick={() => onChange(request.id, 'INSPECTE')}
            className={`${btn} border border-blue-200 text-blue-600 hover:bg-blue-50`}>
            Marquer inspecté
          </button>
        ) : (
          <button disabled={busy} onClick={() => onRefund(request)}
            className={`${btn} bg-badge text-white hover:opacity-90`}>
            Rembourser
          </button>
        )}
      </div>
      {request.status === 'EN_ATTENTE' && (
        <button disabled={busy} onClick={() => onRefund(request)}
          className={`${btn} w-full bg-badge text-white hover:opacity-90 flex items-center justify-center gap-2`}>
          Approuver & Rembourser
        </button>
      )}
    </div>
  )
}

const STEPS = [
  { key: 'EN_ATTENTE', label: 'Demande reçue', icon: 'inbox' },
  { key: 'INSPECTE', label: 'Inspectée', icon: 'search' },
  { key: 'REMBOURSE', label: 'Remboursée', icon: 'payments' },
]

function StatusTrack({ status }) {
  const closed = status === 'FERME'
  const steps = closed ? [STEPS[0], { key: 'FERME', label: 'Rejetée / fermée', icon: 'block' }] : STEPS
  const reached = closed ? steps.length - 1 : Math.max(0, STEPS.findIndex((s) => s.key === status))
  return (
    <ol className="flex items-start">
      {steps.map((s, i) => {
        const done = i <= reached
        const last = i === steps.length - 1
        return (
          <li key={s.key} className="flex-1 flex flex-col items-center text-center relative">
            {!last && <span className={`absolute top-4 left-1/2 w-full h-px ${i < reached ? 'bg-badge' : 'bg-slate-200'}`} />}
            <span className={`relative z-[1] w-8 h-8 rounded-full flex items-center justify-center ${
              done ? (s.key === 'FERME' ? 'bg-slate-700 text-white' : 'bg-badge text-white') : 'bg-white border border-slate-200 text-slate-300'
            }`}>
              <span className="material-symbols-outlined text-[16px]">{s.icon}</span>
            </span>
            <span className={`mt-2 text-[11px] font-semibold ${done ? 'text-slate-700' : 'text-slate-400'}`}>{s.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** Vue complète d'une demande de retour, pour l'inspecter avant de décider. */
function ReturnDetailModal({ request, onClose, onChange, onRefund, busy, onOpenImage, lightboxOpen, onOpenOrder }) {
  const images = evidenceImages(request)
  const proofs = images.filter((i) => !i.reference)
  const [active, setActive] = useState(0)
  const main = images[active] || images[0]

  useEffect(() => {
    setActive(0)
  }, [request?.id])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !lightboxOpen && !document.querySelector('[aria-label="Rembourser le retour"]')) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, lightboxOpen])

  useEffect(() => {
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = overflow }
  }, [])

  return createPortal(
    <div className="fixed inset-0 z-[8000] flex items-center justify-center p-4 sm:p-8" role="dialog" aria-modal="true" aria-label="Demande de retour">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-5xl max-h-full overflow-hidden bg-white rounded-2xl shadow-2xl flex flex-col">
        {/* En-tête */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Demande de retour</p>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-lg font-bold text-slate-800 font-mono">{request.reference}</h2>
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${STATUS_BG[request.status] || ''}`}>
                {STATUS_LABELS[request.status] || request.status}
              </span>
            </div>
          </div>
          <p className="hidden sm:block text-xs text-slate-400 text-right">Reçue le<br /><span className="text-slate-600 font-medium">{formatDateTime(request.createdAt)}</span></p>
          <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500" aria-label="Fermer">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-5">
            {/* Preuves */}
            <div className="md:col-span-3 p-6 md:border-r border-slate-100 bg-slate-50/60">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
                  Photos (preuves) · {proofs.length}
                </p>
                {main && (
                  <button onClick={() => onOpenImage(images, active)} className="text-xs font-semibold text-badge hover:underline flex items-center gap-1">
                    <span className="material-symbols-outlined text-base">open_in_full</span> Plein écran
                  </button>
                )}
              </div>

              {main ? (
                <button
                  type="button"
                  onClick={() => onOpenImage(images, active)}
                  className="group relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-slate-900/5 border border-slate-200 cursor-zoom-in"
                  title="Agrandir pour inspecter"
                >
                  <img src={main.src} alt={main.label} className="absolute inset-0 w-full h-full object-contain" />
                  <span className="absolute left-3 top-3 px-2.5 py-1 rounded-full bg-white/90 text-[11px] font-semibold text-slate-700 shadow-sm">
                    {main.label}
                  </span>
                  <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/25 transition-colors">
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity px-4 py-2 rounded-full bg-white text-slate-800 text-sm font-semibold flex items-center gap-2 shadow-lg">
                      <span className="material-symbols-outlined text-lg">zoom_in</span> Inspecter
                    </span>
                  </span>
                </button>
              ) : (
                <div className="w-full aspect-[4/3] rounded-xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400">
                  <span className="material-symbols-outlined text-4xl mb-2">hide_image</span>
                  Le client n'a joint aucune photo.
                </div>
              )}

              {images.length > 1 && (
                <div className="flex gap-2 mt-3">
                  {images.map((img, i) => (
                    <button
                      key={img.src + i}
                      type="button"
                      onClick={() => setActive(i)}
                      onDoubleClick={() => onOpenImage(images, i)}
                      className={`relative w-20 h-20 rounded-lg overflow-hidden border-2 transition ${i === active ? 'border-badge' : 'border-transparent opacity-70 hover:opacity-100'}`}
                      title={img.label}
                    >
                      <img src={img.src} alt="" className="w-full h-full object-cover" />
                      {img.reference && (
                        <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] font-semibold py-0.5">Catalogue</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              {proofs.length > 0 && request.productImage && (
                <p className="mt-3 text-xs text-slate-400">Comparez les preuves avec la photo catalogue pour vérifier l'état et la conformité.</p>
              )}
            </div>

            {/* Informations */}
            <div className="md:col-span-2 p-6 space-y-6">
              <div>
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-3">Suivi</p>
                <StatusTrack status={request.status} />
              </div>

              <div>
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">Produit retourné</p>
                <div className="flex items-center gap-3">
                  {request.productImage ? (
                    <img src={request.productImage} alt="" className="w-14 h-14 rounded-lg object-cover border border-slate-100 flex-shrink-0" />
                  ) : (
                    <span className="w-14 h-14 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                      <span className="material-symbols-outlined text-slate-400">image</span>
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-800 text-sm">{request.productName}</p>
                    <p className="text-sm text-slate-600">Montant : <span className="font-semibold text-slate-800">{Number(request.amount || 0).toFixed(2)} DT</span></p>
                  </div>
                </div>
                {request.orderId && (
                  <button onClick={() => onOpenOrder(request.orderId)}
                    className="mt-3 w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-slate-200 text-sm hover:bg-slate-50 transition">
                    <span className="text-slate-500 truncate">Commande <span className="font-mono text-slate-700">{request.orderReference}</span></span>
                    <span className="flex items-center gap-1 text-badge font-semibold text-xs shrink-0">Voir <span className="material-symbols-outlined text-base">arrow_forward</span></span>
                  </button>
                )}
              </div>

              <div>
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">Client</p>
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-badge/10 text-badge flex items-center justify-center text-xs font-bold flex-shrink-0">{getInitials(request.customerName)}</span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 text-sm">{request.customerName}</p>
                    {request.customerEmail && (
                      <a href={`mailto:${request.customerEmail}?subject=${encodeURIComponent(`Votre demande de retour ${request.reference}`)}`}
                        className="text-xs text-badge hover:underline break-all">{request.customerEmail}</a>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">Raison du retour</p>
                <div className="bg-slate-50 rounded-xl p-3 border-l-4 border-badge">
                  <p className="font-semibold text-slate-700 text-sm">{request.raison}</p>
                  {request.commentaire ? (
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed whitespace-pre-line">&ldquo;{request.commentaire}&rdquo;</p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-400">Aucun commentaire.</p>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div><dt className="text-slate-400">Reçue le</dt><dd className="text-slate-700 font-medium">{formatDateTime(request.createdAt)}</dd></div>
                <div><dt className="text-slate-400">Mise à jour</dt><dd className="text-slate-700 font-medium">{formatDateTime(request.updatedAt)}</dd></div>
              </dl>
            </div>
          </div>
        </div>

        {/* Décision */}
        <div className="px-6 py-4 border-t border-slate-100 bg-white">
          <div className="sm:max-w-md sm:ml-auto">
            <ReturnActions request={request} onChange={onChange} onRefund={onRefund} busy={busy} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default function Retours() {
  const navigate = useNavigate()
  const [returns, setReturns] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [filterStatut, setFilterStatut] = useState('Tous les Statuts')
  const [filterRaison, setFilterRaison] = useState('Toutes les raisons')
  const [detailOpen, setDetailOpen] = useState(false)
  const [lightbox, setLightbox] = useState(null) // { images, index }
  const [busy, setBusy] = useState(false)
  const closeDetail = useCallback(() => setDetailOpen(false), [])
  const [refundTarget, setRefundTarget] = useState(null)
  const closeRefund = useCallback(() => setRefundTarget(null), [])

  const [editingPolitique, setEditingPolitique] = useState(false)
  const [politique, setPolitique] = useState({
    periode: '30',
    eligibilite: 'Neufs avec etiquettes',
    remboursement: 'Mode original',
    frais: 'Gratuit (Tunisie)',
    conditionsSpeciales: '',
  })
  const [politiqueDraft, setPolitiqueDraft] = useState(politique)

  useEffect(() => { fetchReturns() }, [])

  // Politique enregistrée (Apparence → contenu « retours ») — son mode sert de choix par défaut
  useEffect(() => {
    pageContentApi.getAll()
      .then((pages) => {
        if (pages?.retours) {
          setPolitique((p) => ({ ...p, ...pages.retours }))
          setPolitiqueDraft((p) => ({ ...p, ...pages.retours }))
        }
      })
      .catch(() => {})
  }, [])

  const fetchReturns = async () => {
    try {
      setLoading(true)
      const { data } = await apiClient.get('/admin/returns')
      setReturns(data)
      if (data.length > 0 && !selected) setSelected(data[0])
    } catch {
      toast.error('Erreur lors du chargement des retours')
    } finally {
      setLoading(false)
    }
  }

  const handleStatusChange = async (id, newStatus, refund = null) => {
    setBusy(true)
    try {
      const { data } = await apiClient.patch(`/admin/returns/${id}/status`, { status: newStatus, ...(refund || {}) })
      if (newStatus === 'REMBOURSE') {
        const m = REFUND_METHODS.find((x) => x.key === data.refundMethod)
        toast.success(
          data.refundMethod === 'CARTE_CADEAU'
            ? `Carte cadeau ${data.refundReference} créée pour ${data.customerName}`
            : data.refundMethod === 'AVOIR'
              ? `${Number(data.refundAmount).toFixed(2)} DT crédités sur l'avoir de ${data.customerName}`
              : `Retour marqué remboursé (${m?.label || 'manuel'})`,
        )
      } else {
        toast.success(`Statut mis à jour : ${STATUS_LABELS[newStatus]}`)
      }
      await fetchReturns()
      setSelected(prev => prev?.id === id ? { ...prev, ...data } : prev)
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Erreur lors de la mise à jour du statut')
      return false
    } finally {
      setBusy(false)
    }
    return true
  }

  const openDetail = (r) => {
    setSelected(r)
    setDetailOpen(true)
  }

  const handleSavePolitique = async () => {
    try {
      await pageContentApi.save('retours', politiqueDraft)
      setPolitique(politiqueDraft)
      setEditingPolitique(false)
      toast.success('Politique de retour enregistrée.')
    } catch (err) {
      toast.error(err?.response?.data?.message || "La politique n'a pas pu être enregistrée.")
    }
  }
  const handleCancelPolitique = () => {
    setPolitiqueDraft(politique)
    setEditingPolitique(false)
  }

  const enAttente = returns.filter(r => r.status === 'EN_ATTENTE').length
  const inspectes = returns.filter(r => r.status === 'INSPECTE').length
  const rembourses = returns.filter(r => r.status === 'REMBOURSE').length
  const totalRembourse = returns.filter(r => r.status === 'REMBOURSE').reduce((s, r) => s + (r.refundAmount ?? r.amount ?? 0), 0)

  const kpiData = [
    { label: 'Demandes en attente', value: String(enAttente), icon: 'pending_actions', iconBg: 'bg-amber-50 text-amber-500', sub: enAttente > 0 ? 'À traiter' : 'Aucune', subColor: enAttente > 0 ? 'text-amber-500' : 'text-slate-400' },
    { label: 'Retours approuvés', value: String(rembourses), icon: 'check_circle', iconBg: 'bg-badge/10 text-badge', sub: returns.length > 0 ? `~${Math.round(rembourses / returns.length * 100)}%` : '—', subColor: 'text-badge' },
    { label: 'Remboursements complétés', value: `${totalRembourse.toFixed(2)} DT`, icon: 'payments', iconBg: 'bg-badge/10 text-badge' },
    { label: 'Total demandes', value: String(returns.length), icon: 'analytics', iconBg: 'bg-blue-50 text-blue-500' },
  ]

  const filtered = returns.filter((r) => {
    const matchStatut = filterStatut === 'Tous les Statuts' || r.status === filterStatut
    const matchRaison = filterRaison === 'Toutes les raisons' || r.raison === filterRaison
    return matchStatut && matchRaison
  })

  useEffect(() => {
    if (selected && returns.length > 0) {
      const updated = returns.find(r => r.id === selected.id)
      if (updated) setSelected(updated)
    }
  }, [returns])

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <span className="material-symbols-outlined animate-spin text-4xl text-badge">progress_activity</span>
    </div>
  )

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto w-full">
      {/* Header */}
      <PageHeader title="Retours">
        <PageHeader.SecondaryBtn icon="policy" onClick={() => document.getElementById('politiqueSection')?.scrollIntoView({ behavior: 'smooth' })}>
          Politique
        </PageHeader.SecondaryBtn>
      </PageHeader>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiData.map((k, i) => <KpiCard key={i} {...k} />)}
      </div>

      {/* Filters + count */}
      <div className="flex flex-wrap items-center gap-3">
        <CustomSelect options={statusOptions} value={filterStatut} onChange={setFilterStatut} />
        <CustomSelect options={raisonOptions} value={filterRaison} onChange={setFilterRaison} />
        <span className="ml-auto text-xs text-slate-400">{filtered.length} sur {returns.length} demandes</span>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-12 gap-6">
        {/* Left: Table + Politique */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          {/* Table */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-4 text-left font-semibold">ID Retour</th>
                    <th className="py-3 px-4 text-left font-semibold">Commande</th>
                    <th className="py-3 px-4 text-left font-semibold">Client</th>
                    <th className="py-3 px-4 text-left font-semibold">Produit</th>
                    <th className="py-3 px-4 text-left font-semibold">Statut</th>
                    <th className="py-3 px-4 text-right font-semibold">Montant</th>
                    <th className="py-3 pr-4 w-10"><span className="sr-only">Ouvrir</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={7} className="py-16 text-center text-slate-400">
                      <span className="material-symbols-outlined text-4xl block mb-2">assignment_return</span>
                      Aucune demande de retour
                    </td></tr>
                  ) : filtered.map(r => (
                    <tr
                      key={r.id}
                      onClick={() => setSelected(r)}
                      onDoubleClick={() => openDetail(r)}
                      title="Double-cliquez pour ouvrir la demande"
                      className={`border-t border-slate-100 cursor-pointer transition-colors hover:bg-slate-50 ${selected?.id === r.id ? 'bg-badge/5' : ''}`}
                    >
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs font-bold text-badge">#{r.reference?.slice(-8)}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs text-slate-500">#{r.orderReference?.slice(-8) || '—'}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-full bg-badge/10 text-badge flex items-center justify-center text-[10px] font-bold flex-shrink-0">{getInitials(r.customerName)}</span>
                          <span className="font-medium text-slate-700 truncate max-w-[100px]">{r.customerName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 truncate max-w-[120px]">{r.productName}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold ${STATUS_BG[r.status] || 'bg-slate-100'}`}>
                          {STATUS_LABELS[r.status] || r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-800">{r.amount?.toFixed(1)}</td>
                      <td className="py-3 pr-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); openDetail(r) }}
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-badge hover:bg-badge/10 transition"
                          title="Ouvrir la demande"
                          aria-label={`Ouvrir la demande ${r.reference}`}
                        >
                          <span className="material-symbols-outlined text-[20px]">open_in_new</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination info */}
            {filtered.length > 0 && (
              <div className="px-4 py-3 border-t border-slate-100 text-xs text-slate-400 flex items-center justify-between">
                <span>Affichage 1 à {filtered.length} sur {filtered.length} résultats</span>
              </div>
            )}
          </div>

          {/* Politique de retour */}
          <div id="politiqueSection" className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-lg font-bold text-slate-800">Politique de retour actuelle</h3>
              {!editingPolitique ? (
                <button onClick={() => { setPolitiqueDraft(politique); setEditingPolitique(true) }}
                  className="flex items-center gap-1.5 text-badge text-sm font-medium hover:underline">
                  Modifier la configuration <span className="material-symbols-outlined text-base">arrow_forward</span>
                </button>
              ) : (
                <div className="flex gap-2">
                  <button onClick={handleCancelPolitique} className="px-4 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">Annuler</button>
                  <button onClick={handleSavePolitique} className="px-4 py-1.5 text-sm rounded-lg bg-badge text-white hover:opacity-90">Enregistrer</button>
                </div>
              )}
            </div>

            {editingPolitique ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-500 mb-1 block font-medium uppercase tracking-wider">Période autorisée</label>
                  <input type="number" value={politiqueDraft.periode} onChange={e => setPolitiqueDraft({ ...politiqueDraft, periode: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block font-medium uppercase tracking-wider">Éligibilité</label>
                  <CustomSelect options={eligibiliteOptions} value={politiqueDraft.eligibilite}
                    onChange={v => setPolitiqueDraft({ ...politiqueDraft, eligibilite: v })} />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block font-medium uppercase tracking-wider">Remboursement</label>
                  <CustomSelect options={modeOptions} value={politiqueDraft.remboursement}
                    onChange={v => setPolitiqueDraft({ ...politiqueDraft, remboursement: v })} />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block font-medium uppercase tracking-wider">Frais de retour</label>
                  <CustomSelect options={fraisOptions} value={politiqueDraft.frais}
                    onChange={v => setPolitiqueDraft({ ...politiqueDraft, frais: v })} />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-slate-500 mb-1 block font-medium uppercase tracking-wider">Conditions spéciales</label>
                  <textarea value={politiqueDraft.conditionsSpeciales}
                    onChange={e => setPolitiqueDraft({ ...politiqueDraft, conditionsSpeciales: e.target.value })}
                    rows={2} className="w-full border border-slate-200 rounded-lg p-2.5 text-sm" placeholder="Conditions supplémentaires..." />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div>
                  <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">Période autorisée</p>
                  <p className="font-bold text-slate-800">{politique.periode} jours après réception</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">Éligibilité</p>
                  <p className="font-bold text-slate-800">{politique.eligibilite}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">Remboursement</p>
                  <p className="font-bold text-slate-800">{politique.remboursement}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">Frais de retour</p>
                  <p className="font-bold text-slate-800">{politique.frais}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Detail panel */}
        <div className="col-span-12 lg:col-span-4">
          {selected ? (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden sticky top-6">
              {/* Panel header */}
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-slate-800">Détails de la demande</h3>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${STATUS_BG[selected.status] || ''}`}>
                    {STATUS_LABELS[selected.status] || selected.status}
                  </span>
                  <button onClick={() => setDetailOpen(true)}
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-badge hover:bg-badge/10 transition"
                    title="Ouvrir la demande en grand" aria-label="Ouvrir la demande en grand">
                    <span className="material-symbols-outlined text-[20px]">open_in_full</span>
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* Product card */}
                <div className="flex items-center gap-3">
                  {selected.productImage ? (
                    <img src={selected.productImage} alt="" className="w-12 h-12 rounded-lg object-cover border border-slate-100 flex-shrink-0" />
                  ) : (
                    <span className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                      <span className="material-symbols-outlined text-slate-400 text-xl">image</span>
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400 uppercase tracking-wider">Commande {selected.orderReference}</p>
                    <p className="font-bold text-slate-800 text-sm truncate">{selected.productName}</p>
                    <p className="text-[11px] text-slate-400">Réf: {selected.reference}</p>
                  </div>
                </div>

                {/* Client info */}
                <div>
                  <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">Informations client</p>
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-badge/10 text-badge flex items-center justify-center text-xs font-bold flex-shrink-0">{getInitials(selected.customerName)}</span>
                    <div>
                      <p className="font-semibold text-slate-800 text-sm">{selected.customerName}</p>
                      <p className="text-xs text-slate-400">{selected.customerEmail}</p>
                    </div>
                  </div>
                </div>

                {/* Raison du retour */}
                <div>
                  <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">Raison du retour</p>
                  <div className="bg-slate-50 rounded-xl p-3 border-l-4 border-badge">
                    <p className="font-semibold text-slate-700 text-sm mb-1">{selected.raison}</p>
                    {selected.commentaire && (
                      <p className="text-xs text-slate-500 italic leading-relaxed">&ldquo;{selected.commentaire}&rdquo;</p>
                    )}
                  </div>
                </div>

                {/* Photos */}
                <div>
                  <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">Photos (preuves)</p>
                  <div className="flex gap-2">
                    {(() => {
                      const imgs = evidenceImages(selected)
                      const proofs = imgs.filter((img) => !img.reference)
                      return proofs.length ? proofs.map((img, i) => (
                        <EvidenceThumb key={img.src + i} image={img} className="w-20 h-20" onOpen={() => setLightbox({ images: imgs, index: i })} />
                      )) : <><EmptyThumb className="w-20 h-20" /><span className="self-center text-xs text-slate-400">Aucune photo jointe</span></>
                    })()}
                  </div>
                </div>

                <button onClick={() => setDetailOpen(true)}
                  className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-700 font-medium text-sm hover:bg-slate-50 transition flex items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-lg">visibility</span> Ouvrir la demande
                </button>

                {/* Actions */}
                <div className="pt-3 border-t border-slate-100">
                  <ReturnActions request={selected} onChange={handleStatusChange} onRefund={setRefundTarget} busy={busy} />
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
              <span className="material-symbols-outlined text-5xl text-slate-200 block mb-3">assignment_return</span>
              <p className="text-slate-400 text-sm">Sélectionnez une demande<br />pour voir les détails</p>
            </div>
          )}
        </div>
      </div>

      {detailOpen && selected && (
        <ReturnDetailModal
          request={selected}
          busy={busy}
          onClose={closeDetail}
          onChange={handleStatusChange}
          onRefund={setRefundTarget}
          onOpenImage={(images, index) => setLightbox({ images, index })}
          lightboxOpen={!!lightbox}
          onOpenOrder={(orderId) => navigate(`/commandes/${orderId}`)}
        />
      )}
      {refundTarget && (
        <RefundDialog
          request={refundTarget}
          defaultMethod={politique.remboursement}
          busy={busy}
          onCancel={closeRefund}
          onConfirm={async (refund) => {
            const done = await handleStatusChange(refundTarget.id, 'REMBOURSE', refund)
            if (done) setRefundTarget(null)
          }}
        />
      )}
      {lightbox && (
        <ImageLightbox
          images={lightbox.images}
          index={lightbox.index}
          title={selected ? `Retour ${selected.reference} · ${selected.productName}` : 'Preuves'}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  )
}
