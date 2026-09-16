import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const ICONS = [
  { name: 'handshake', keywords: 'poignee main atelier fait' },
  { name: 'eco', keywords: 'feuille nature bio lin ecologique' },
  { name: 'schedule', keywords: 'horloge temps series' },
  { name: 'local_shipping', keywords: 'livraison camion' },
  { name: 'cached', keywords: 'retour echange recycle' },
  { name: 'verified', keywords: 'certifie check valide' },
  { name: 'payments', keywords: 'paiement carte argent' },
  { name: 'credit_card', keywords: 'carte bancaire' },
  { name: 'account_balance_wallet', keywords: 'portefeuille especes' },
  { name: 'favorite', keywords: 'coeur aime' },
  { name: 'star', keywords: 'etoile vedette' },
  { name: 'workspace_premium', keywords: 'premium qualite' },
  { name: 'diamond', keywords: 'luxe brillant' },
  { name: 'auto_awesome', keywords: 'eclat etoiles' },
  { name: 'handyman', keywords: 'outil artisan' },
  { name: 'architecture', keywords: 'compas design' },
  { name: 'palette', keywords: 'couleur matiere' },
  { name: 'texture', keywords: 'tissu texture' },
  { name: 'chair', keywords: 'chaise salon' },
  { name: 'weekend', keywords: 'canape coussin' },
  { name: 'bed', keywords: 'lit chambre' },
  { name: 'light', keywords: 'lampe lumiere' },
  { name: 'light_mode', keywords: 'soleil lumiere' },
  { name: 'wb_sunny', keywords: 'soleil' },
  { name: 'spa', keywords: 'bien etre' },
  { name: 'yard', keywords: 'plante nature' },
  { name: 'forest', keywords: 'foret bois' },
  { name: 'water_drop', keywords: 'eau goutte' },
  { name: 'local_florist', keywords: 'fleur' },
  { name: 'inventory_2', keywords: 'produit carton stock' },
  { name: 'shopping_bag', keywords: 'sac panier' },
  { name: 'shopping_cart', keywords: 'caddie' },
  { name: 'storefront', keywords: 'boutique magasin' },
  { name: 'store', keywords: 'magasin' },
  { name: 'apartment', keywords: 'immeuble interieur' },
  { name: 'home', keywords: 'maison accueil' },
  { name: 'cottage', keywords: 'maison atelier' },
  { name: 'warehouse', keywords: 'entrepot' },
  { name: 'package_2', keywords: 'colis paquet' },
  { name: 'box', keywords: 'boite' },
  { name: 'redeem', keywords: 'cadeau' },
  { name: 'card_giftcard', keywords: 'bon cadeau' },
  { name: 'sell', keywords: 'promo etiquette' },
  { name: 'loyalty', keywords: 'fidelite carte' },
  { name: 'percent', keywords: 'reduction pourcent' },
  { name: 'local_offer', keywords: 'offre promo' },
  { name: 'new_releases', keywords: 'nouveau' },
  { name: 'bolt', keywords: 'rapide eclair' },
  { name: 'speed', keywords: 'express' },
  { name: 'schedule_send', keywords: 'envoi' },
  { name: 'flight', keywords: 'avion' },
  { name: 'public', keywords: 'monde international' },
  { name: 'pin_drop', keywords: 'lieu pin' },
  { name: 'location_on', keywords: 'adresse' },
  { name: 'map', keywords: 'carte' },
  { name: 'support_agent', keywords: 'service client' },
  { name: 'headset_mic', keywords: 'assistance' },
  { name: 'chat', keywords: 'message' },
  { name: 'mail', keywords: 'email courrier' },
  { name: 'call', keywords: 'telephone' },
  { name: 'smartphone', keywords: 'mobile' },
  { name: 'lock', keywords: 'securite cadenas' },
  { name: 'verified_user', keywords: 'compte securise' },
  { name: 'shield', keywords: 'protection' },
  { name: 'health_and_safety', keywords: 'securite' },
  { name: 'thumb_up', keywords: 'like avis' },
  { name: 'reviews', keywords: 'avis etoiles' },
  { name: 'grade', keywords: 'note' },
  { name: 'volunteer_activism', keywords: 'don main coeur' },
  { name: 'diversity_3', keywords: 'equipe communaute' },
  { name: 'groups', keywords: 'groupe' },
  { name: 'person', keywords: 'compte' },
  { name: 'face', keywords: 'visage' },
  { name: 'checkroom', keywords: 'vetement' },
  { name: 'styler', keywords: 'style' },
  { name: 'cut', keywords: 'ciseaux couture' },
  { name: 'content_cut', keywords: 'coupe' },
  { name: 'brush', keywords: 'pinceau' },
  { name: 'format_paint', keywords: 'peinture' },
  { name: 'draw', keywords: 'dessin' },
  { name: 'design_services', keywords: 'conception' },
  { name: 'straighten', keywords: 'regle mesure' },
  { name: 'square_foot', keywords: 'dimension' },
  { name: 'category', keywords: 'categories' },
  { name: 'grid_view', keywords: 'grille' },
  { name: 'view_in_ar', keywords: '3d' },
  { name: 'photo_camera', keywords: 'photo' },
  { name: 'image', keywords: 'image' },
  { name: 'collections', keywords: 'galerie' },
  { name: 'auto_fix_high', keywords: 'magie' },
  { name: 'wb_incandescent', keywords: 'ampoule idee' },
  { name: 'lightbulb', keywords: 'idee' },
  { name: 'tips_and_updates', keywords: 'conseil' },
  { name: 'menu_book', keywords: 'livre savoir' },
  { name: 'auto_stories', keywords: 'histoire' },
  { name: 'history_edu', keywords: 'heritage' },
  { name: 'school', keywords: 'savoir' },
  { name: 'psychology', keywords: 'esprit' },
  { name: 'favorite_border', keywords: 'coeur vide' },
  { name: 'spa', keywords: 'detente' },
  { name: 'self_improvement', keywords: 'bien etre' },
  { name: 'all_inclusive', keywords: 'infini inclus' },
  { name: 'loop', keywords: 'cycle' },
  { name: 'recycling', keywords: 'recyclage' },
  { name: 'compost', keywords: 'compost' },
  { name: 'energy_savings_leaf', keywords: 'energie feuille' },
  { name: 'nest_eco_leaf', keywords: 'eco feuille' },
  { name: 'water', keywords: 'eau' },
  { name: 'air', keywords: 'air' },
  { name: 'sunny', keywords: 'ensoleille' },
  { name: 'nights_stay', keywords: 'nuit' },
  { name: 'hotel', keywords: 'hotel' },
  { name: 'kitchen', keywords: 'cuisine' },
  { name: 'bathtub', keywords: 'bain' },
  { name: 'chair_alt', keywords: 'siege' },
  { name: 'table_bar', keywords: 'table' },
  { name: 'door_front', keywords: 'porte' },
  { name: 'window', keywords: 'fenetre' },
  { name: 'countertops', keywords: 'plan travail' },
  { name: 'foundation', keywords: 'base' },
  { name: 'carpenter', keywords: 'bois menuisier' },
  { name: 'hardware', keywords: 'quincaillerie' },
  { name: 'build', keywords: 'construire' },
  { name: 'construction', keywords: 'chantier' },
  { name: 'precision_manufacturing', keywords: 'fabrication' },
  { name: 'factory', keywords: 'usine atelier' },
  { name: 'precision_manufacturing', keywords: 'machine' },
  { name: 'settings', keywords: 'reglages' },
  { name: 'tune', keywords: 'ajuster' },
  { name: 'done', keywords: 'ok check' },
  { name: 'done_all', keywords: 'double check' },
  { name: 'task_alt', keywords: 'tache' },
  { name: 'new_label', keywords: 'nouveau label' },
  { name: 'bookmark', keywords: 'signet' },
  { name: 'flag', keywords: 'drapeau' },
  { name: 'push_pin', keywords: 'epingler' },
  { name: 'campaign', keywords: 'annonce' },
  { name: 'notifications', keywords: 'cloche' },
  { name: 'schedule', keywords: 'horaire' },
  { name: 'event', keywords: 'evenement' },
  { name: 'calendar_month', keywords: 'calendrier' },
  { name: 'timer', keywords: 'minuteur' },
  { name: 'hourglass_empty', keywords: 'sablier' },
  { name: 'update', keywords: 'mise a jour' },
  { name: 'sync', keywords: 'sync' },
  { name: 'cloud_done', keywords: 'cloud' },
  { name: 'wifi', keywords: 'wifi' },
  { name: 'qr_code_2', keywords: 'qr' },
  { name: 'print', keywords: 'imprimer' },
  { name: 'description', keywords: 'document' },
  { name: 'receipt_long', keywords: 'facture' },
  { name: 'assignment', keywords: 'fiche' },
  { name: 'inventory', keywords: 'inventaire' },
  { name: 'list_alt', keywords: 'liste' },
  { name: 'dashboard', keywords: 'tableau' },
  { name: 'insights', keywords: 'stats' },
  { name: 'trending_up', keywords: 'hausse' },
  { name: 'savings', keywords: 'economie' },
  { name: 'attach_money', keywords: 'prix dinar' },
  { name: 'currency_exchange', keywords: 'change' },
  { name: 'local_mall', keywords: 'centre commercial' },
  { name: 'attractions', keywords: 'attraction' },
  { name: 'celebration', keywords: 'fete' },
  { name: 'cake', keywords: 'anniversaire' },
  { name: 'local_cafe', keywords: 'cafe' },
  { name: 'restaurant', keywords: 'restaurant' },
  { name: 'wine_bar', keywords: 'vin' },
  { name: 'pets', keywords: 'animaux' },
  { name: 'child_care', keywords: 'enfant' },
  { name: 'elderly', keywords: 'senior' },
  { name: 'accessibility_new', keywords: 'accessibilite' },
  { name: 'fitness_center', keywords: 'sport' },
  { name: 'hiking', keywords: 'randonnee' },
  { name: 'sailing', keywords: 'voile' },
  { name: 'directions_car', keywords: 'voiture' },
  { name: 'two_wheeler', keywords: 'moto' },
  { name: 'pedal_bike', keywords: 'velo' },
  { name: 'train', keywords: 'train' },
  { name: 'sailing', keywords: 'bateau' },
]

const UNIQUE = [...new Map(ICONS.map((i) => [i.name, i])).values()]

export default function IconPicker({ value = '', onChange, placeholder = 'Choisir une icône' }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 320 })
  const btnRef = useRef(null)
  const panelRef = useRef(null)
  const searchRef = useRef(null)

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return UNIQUE
    return UNIQUE.filter((i) => i.name.includes(q) || i.keywords.includes(q))
  }, [query])

  const openPanel = () => {
    if (btnRef.current) {
      const r = btnRef.current.getBoundingClientRect()
      const width = Math.min(340, Math.max(280, window.innerWidth - 24))
      let left = r.left
      if (left + width > window.innerWidth - 12) left = window.innerWidth - width - 12
      const spaceBelow = window.innerHeight - r.bottom
      const openUp = spaceBelow < 360 && r.top > 360
      setCoords({
        top: openUp ? Math.max(12, r.top - 348) : r.bottom + 8,
        left,
        width,
      })
    }
    setOpen(true)
    setQuery('')
  }

  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => searchRef.current?.focus(), 30)
    const onDoc = (e) => {
      if (btnRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => {
      clearTimeout(t)
      document.removeEventListener('mousedown', onDoc)
    }
  }, [open])

  return (
    <div>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openPanel())}
        className="w-full flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold hover:border-brand/40 focus:ring-2 focus:ring-brand outline-none"
      >
        <span className="w-8 h-8 rounded-md bg-white border border-slate-100 flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-brand text-[20px]">{value || 'add_reaction'}</span>
        </span>
        <span className={`flex-1 text-left truncate ${value ? 'text-slate-700' : 'text-slate-400'}`}>
          {value || placeholder}
        </span>
        <span className="material-symbols-outlined text-slate-400 text-base">expand_more</span>
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              zIndex: 80,
            }}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="p-2 border-b border-slate-100">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400 text-lg">
                  search
                </span>
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher une icône…"
                  className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-brand"
                />
              </div>
            </div>
            <div className="max-h-64 overflow-y-auto p-2">
              {matches.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">Aucune icône pour « {query} »</p>
              ) : (
                <div className="grid grid-cols-6 gap-1">
                  {matches.map((icon) => (
                    <button
                      key={icon.name}
                      type="button"
                      title={icon.name}
                      onClick={() => {
                        onChange(icon.name)
                        setOpen(false)
                      }}
                      className={`aspect-square rounded-xl flex items-center justify-center hover:bg-brand/10 ${
                        value === icon.name ? 'bg-brand/10 ring-1 ring-brand' : ''
                      }`}
                    >
                      <span className="material-symbols-outlined text-[22px] text-slate-700">{icon.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
