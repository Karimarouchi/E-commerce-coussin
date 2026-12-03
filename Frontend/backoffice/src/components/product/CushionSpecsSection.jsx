import CustomSelect from '../ui/CustomSelect'

/* ─────────────────────────────────────────────────────────────────────────────
   Fiche coussin — caractéristiques propres aux coussins Maloo.
   Partagé par AjouterProduit et EditProduit.
   ───────────────────────────────────────────────────────────────────────────── */

export const EMPTY_CUSHION_SPECS = {
  matiere: '',
  garnissage: 'Plumes & duvet',
  forme: 'Carré',
  dehoussable: true,
  fermeture: 'Zip invisible',
  entretien: '',
  utilisation: 'Intérieur',
}

const GARNISSAGE_OPTIONS = [
  'Plumes & duvet',
  'Fibre polyester recyclée',
  'Mousse haute résilience',
  'Kapok naturel',
  'Housse seule (sans garnissage)',
]

const FORME_OPTIONS = ['Carré', 'Rectangulaire (lombaire)', 'Rond', 'Galette d’assise', 'Traversin']

const FERMETURE_OPTIONS = ['Zip invisible', 'Boutons', 'Rabat portefeuille', 'Liens noués', 'Cousu (non déhoussable)']

const UTILISATION_OPTIONS = ['Intérieur', 'Extérieur', 'Intérieur & extérieur']

const withCurrent = (list, value) => {
  const opts = list.map((v) => ({ value: v, label: v }))
  if (value && !list.includes(value)) opts.unshift({ value, label: value })
  return opts
}

export function cushionSpecsFromProduct(p = {}) {
  return {
    matiere: p.matiere || '',
    garnissage: p.garnissage || '',
    forme: p.forme || '',
    dehoussable: p.dehoussable !== false,
    fermeture: p.fermeture || '',
    entretien: p.entretien || '',
    utilisation: p.utilisation || '',
  }
}

export function cushionSpecsPayload(specs) {
  const clean = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null)
  return {
    matiere: clean(specs.matiere),
    garnissage: clean(specs.garnissage),
    forme: clean(specs.forme),
    dehoussable: Boolean(specs.dehoussable),
    fermeture: clean(specs.fermeture),
    entretien: clean(specs.entretien),
    utilisation: clean(specs.utilisation),
  }
}

function FieldLabel({ children, hint }) {
  return (
    <div className="mb-2">
      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">{children}</label>
      {hint && <p className="text-[10px] text-slate-400 mt-1">{hint}</p>}
    </div>
  )
}

const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm focus:ring-2 focus:ring-brand focus:border-brand transition-all placeholder:text-slate-400 outline-none'

export default function CushionSpecsSection({ specs, onChange }) {
  const set = (key) => (value) => onChange({ ...specs, [key]: value })

  return (
    <div className="bg-white rounded-custom border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-8 py-5 border-b border-slate-100 bg-slate-50/30 flex justify-between items-center">
        <div>
          <h3 className="font-bold text-slate-800">Fiche coussin</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">Affichée sur la fiche produit : composition, confection et entretien.</p>
        </div>
        <span className="material-symbols-outlined text-brand">weekend</span>
      </div>
      <div className="p-8 space-y-6">
        <div>
          <FieldLabel hint="Composition de la housse, telle qu’affichée sous le nom du produit.">Matière de la housse</FieldLabel>
          <input
            className={inputCls}
            value={specs.matiere}
            onChange={(e) => set('matiere')(e.target.value)}
            placeholder="Ex : 100 % lin lavé"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <FieldLabel>Garnissage</FieldLabel>
            <CustomSelect value={specs.garnissage} onChange={set('garnissage')} options={withCurrent(GARNISSAGE_OPTIONS, specs.garnissage)} />
          </div>
          <div>
            <FieldLabel>Forme</FieldLabel>
            <CustomSelect value={specs.forme} onChange={set('forme')} options={withCurrent(FORME_OPTIONS, specs.forme)} />
          </div>
          <div>
            <FieldLabel>Fermeture</FieldLabel>
            <CustomSelect value={specs.fermeture} onChange={set('fermeture')} options={withCurrent(FERMETURE_OPTIONS, specs.fermeture)} />
          </div>
          <div>
            <FieldLabel>Usage</FieldLabel>
            <CustomSelect value={specs.utilisation} onChange={set('utilisation')} options={withCurrent(UTILISATION_OPTIONS, specs.utilisation)} />
          </div>
        </div>

        <div
          className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3 cursor-pointer"
          onClick={() => set('dehoussable')(!specs.dehoussable)}
        >
          <div>
            <p className="text-sm font-bold text-slate-800">Housse déhoussable</p>
            <p className="text-xs text-slate-500">La housse s’enlève pour être lavée séparément.</p>
          </div>
          <span
            className={`relative inline-flex w-10 h-6 rounded-full transition-colors flex-shrink-0 ${
              specs.dehoussable ? 'bg-brand' : 'bg-slate-200'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                specs.dehoussable ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </span>
        </div>

        <div>
          <FieldLabel hint="Laissez vide pour afficher les conseils d’entretien Maloo par défaut.">Conseils d’entretien</FieldLabel>
          <textarea
            rows={3}
            className={`${inputCls} resize-none`}
            value={specs.entretien}
            onChange={(e) => set('entretien')(e.target.value)}
            placeholder="Ex : Housse lavable à 30 °C, cycle délicat. Séchage à plat."
          />
        </div>
      </div>
    </div>
  )
}
