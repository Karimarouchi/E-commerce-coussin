import { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-toastify'
import { pageContentApi } from '../api/pageContentApi'
import { PAGE_DEFAULTS, mergePage } from '../utils/pageDefaults'
import { Label, Input, TextArea, SectionCard, ImageField, Hint } from '../components/content/ContentFields'
import IconPicker from '../components/ui/IconPicker'
import {
  invalidateFoPreviewCache,
  FoPreviewPanel,
  FoPagePreview,
} from '../components/previews/FoShopPreview'

/*
 * Apparence → Pages : les textes et images des pages du Front Office autres que l'accueil.
 * Chaque page est un petit document JSON (PageContent côté serveur) ; ce qui n'est pas
 * renseigné garde la valeur par défaut de utils/pageDefaults.js.
 */

const PAGES = [
  { key: 'boutique', label: 'Boutique', icon: 'storefront', url: 'localhost:3001/produits' },
  { key: 'produit', label: 'Fiche produit', icon: 'chair', url: 'localhost:3001/produit/…' },
  { key: 'panier', label: 'Panier', icon: 'shopping_bag', url: 'localhost:3001/panier' },
  { key: 'connexion', label: 'Connexion', icon: 'login', url: 'localhost:3001/login' },
]
const EDITABLE = PAGES.map((p) => p.key)

const MAX_ADVANTAGES = 4
const MAX_REASSURANCE = 4

function emptyPages() {
  return Object.fromEntries(EDITABLE.map((key) => [key, mergePage(key)]))
}

/** Liste d'items { icon, title?, text } : ajout, suppression, réordonnancement. */
function ItemList({ items, onChange, withTitle = false, max, addLabel }) {
  const update = (index, field, value) => onChange(items.map((it, i) => (i === index ? { ...it, [field]: value } : it)))
  const move = (index, dir) => {
    const target = index + dir
    if (target < 0 || target >= items.length) return
    const next = [...items]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }
  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="grid grid-cols-12 gap-3 items-start bg-slate-50 border border-slate-100 rounded-xl p-4">
          <div className="col-span-12 sm:col-span-3">
            <Label>Icône</Label>
            <IconPicker value={item.icon || ''} onChange={(name) => update(index, 'icon', name)} />
          </div>
          {withTitle && (
            <div className="col-span-12 sm:col-span-3">
              <Label>Titre</Label>
              <Input value={item.title || ''} onChange={(e) => update(index, 'title', e.target.value)} />
            </div>
          )}
          <div className={`col-span-12 ${withTitle ? 'sm:col-span-4' : 'sm:col-span-7'}`}>
            <Label>Texte</Label>
            <Input value={item.text || ''} onChange={(e) => update(index, 'text', e.target.value)} />
          </div>
          <div className="col-span-12 sm:col-span-2 flex sm:justify-end gap-0.5 sm:pt-6">
            <button type="button" onClick={() => move(index, -1)} className="p-1.5 text-slate-400 hover:text-brand" aria-label="Monter">
              <span className="material-symbols-outlined text-base">arrow_upward</span>
            </button>
            <button type="button" onClick={() => move(index, 1)} className="p-1.5 text-slate-400 hover:text-brand" aria-label="Descendre">
              <span className="material-symbols-outlined text-base">arrow_downward</span>
            </button>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              className="p-1.5 text-slate-400 hover:text-red-500"
              aria-label="Supprimer"
            >
              <span className="material-symbols-outlined text-base">delete</span>
            </button>
          </div>
        </div>
      ))}
      {items.length < max && (
        <button
          type="button"
          onClick={() => onChange([...items, { icon: 'check', title: '', text: '' }])}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-brand border border-brand/20 rounded-lg hover:bg-brand/5"
        >
          <span className="material-symbols-outlined text-base">add</span>
          {addLabel}
        </button>
      )}
    </div>
  )
}

function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4" />
      <span className="text-sm font-bold text-slate-700">{label}</span>
    </label>
  )
}

export default function PagesEditor() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [active, setActive] = useState('boutique')
  const [pages, setPages] = useState(emptyPages)
  const [saved, setSaved] = useState(emptyPages)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await pageContentApi.getAll()
      const next = Object.fromEntries(EDITABLE.map((key) => [key, mergePage(key, data?.[key])]))
      setPages(next)
      setSaved(next)
    } catch {
      toast.error('Erreur lors du chargement des pages')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const page = pages[active]
  const setField = (field) => (e) => {
    const value = e?.target ? e.target.value : e
    setPages((prev) => ({ ...prev, [active]: { ...prev[active], [field]: value } }))
  }
  const dirtyKeys = EDITABLE.filter((key) => JSON.stringify(pages[key]) !== JSON.stringify(saved[key]))

  const handleSave = async () => {
    if (!dirtyKeys.length) {
      toast.info('Aucune modification à enregistrer')
      return
    }
    setSaving(true)
    try {
      await Promise.all(dirtyKeys.map((key) => pageContentApi.save(key, pages[key])))
      setSaved(pages)
      invalidateFoPreviewCache()
      toast.success(dirtyKeys.length > 1 ? `${dirtyKeys.length} pages enregistrées` : 'Page enregistrée')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Erreur lors de la sauvegarde')
    } finally {
      setSaving(false)
    }
  }

  const resetPage = () => {
    setPages((prev) => ({ ...prev, [active]: JSON.parse(JSON.stringify(PAGE_DEFAULTS[active])) }))
    toast.info('Textes par défaut rétablis — enregistrez pour appliquer')
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <div className="animate-spin w-8 h-8 border-4 border-brand border-t-transparent rounded-full" />
      </div>
    )
  }

  const meta = PAGES.find((p) => p.key === active)

  return (
    <div className="grid grid-cols-12 gap-8 items-start pb-28">
      <div className="col-span-12 lg:col-span-7 space-y-8">
        {/* Choix de la page */}
        <div className="flex flex-wrap gap-2">
          {PAGES.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setActive(p.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition-all ${
                active === p.key ? 'border-brand bg-brand/10 text-brand' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
              }`}
            >
              <span className="material-symbols-outlined text-lg">{p.icon}</span>
              {p.label}
              {dirtyKeys.includes(p.key) && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Modifiée" />}
            </button>
          ))}
        </div>

        {active === 'boutique' && (
          <>
            <SectionCard
              icon="title"
              title="En-tête de la boutique"
              hint="Page /produits. Les pages catégorie gardent le nom, la description et l’image de leur catégorie."
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-5">
                  <div>
                    <Label>Sur-titre</Label>
                    <Input value={page.eyebrow} onChange={setField('eyebrow')} placeholder="Boutique" />
                  </div>
                  <div>
                    <Label>Titre</Label>
                    <Input value={page.title} onChange={setField('title')} placeholder="Boutique" />
                  </div>
                  <div>
                    <Label>Introduction</Label>
                    <TextArea value={page.intro} onChange={setField('intro')} placeholder="Coussins en lin lavé, bouclette et velours…" />
                    <Hint>Laissez vide pour ne rien afficher.</Hint>
                  </div>
                </div>
                <ImageField label="Image (facultative)" value={page.imageUrl} onChange={setField('imageUrl')} />
              </div>
            </SectionCard>
            <SectionCard icon="verified" title="Bandeau d’avantages" hint="En bas de la boutique : livraison, paiement, retours, conseil…">
              <div className="mb-5">
                <Toggle checked={page.showAdvantages !== false} onChange={setField('showAdvantages')} label="Afficher le bandeau" />
              </div>
              {page.showAdvantages !== false && (
                <ItemList
                  items={page.advantages || []}
                  onChange={setField('advantages')}
                  withTitle
                  max={MAX_ADVANTAGES}
                  addLabel="Ajouter un avantage"
                />
              )}
            </SectionCard>
          </>
        )}

        {active === 'produit' && (
          <>
            <SectionCard icon="verified_user" title="Garanties sous le bouton" hint="Courtes lignes sous « Ajouter au panier ». Supprimez-les toutes pour masquer.">
              <ItemList
                items={page.reassurance || []}
                onChange={setField('reassurance')}
                max={MAX_REASSURANCE}
                addLabel="Ajouter une garantie"
              />
            </SectionCard>
            <SectionCard icon="menu_book" title="Onglets d’information" hint="Textes communs à toutes les fiches. Un onglet vide est masqué.">
              <div className="space-y-5">
                <div>
                  <Label>Entretien</Label>
                  <TextArea value={page.careText} onChange={setField('careText')} />
                  <Hint>S’ajoute au conseil d’entretien propre à chaque produit.</Hint>
                </div>
                <div>
                  <Label>Livraison</Label>
                  <TextArea value={page.shippingText} onChange={setField('shippingText')} className="min-h-[72px]" />
                </div>
                <div>
                  <Label>Retours &amp; paiement</Label>
                  <TextArea value={page.returnsText} onChange={setField('returnsText')} className="min-h-[72px]" />
                </div>
              </div>
            </SectionCard>
            <SectionCard icon="dashboard" title="Produits associés" hint="Section en bas de la fiche.">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <Label>Sur-titre</Label>
                  <Input value={page.relatedEyebrow} onChange={setField('relatedEyebrow')} placeholder="À associer" />
                </div>
                <div>
                  <Label>Titre</Label>
                  <Input value={page.relatedTitle} onChange={setField('relatedTitle')} placeholder="Vous aimerez aussi" />
                </div>
              </div>
            </SectionCard>
          </>
        )}

        {active === 'panier' && (
          <>
            <SectionCard icon="shopping_bag" title="Panier" hint="Titre de la page et message affiché sous le total.">
              <div className="space-y-5">
                <div>
                  <Label>Titre de la page</Label>
                  <Input value={page.title} onChange={setField('title')} placeholder="Votre panier" />
                </div>
                <div>
                  <Label>Note sous le total</Label>
                  <TextArea
                    value={page.note}
                    onChange={setField('note')}
                    className="min-h-[72px]"
                    placeholder="Livraison offerte dès 120 DT · Paiement à la livraison"
                  />
                  <Hint>Idéal pour rappeler un code promo ou la livraison offerte. Laissez vide pour masquer.</Hint>
                </div>
              </div>
            </SectionCard>
            <SectionCard icon="remove_shopping_cart" title="Panier vide">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <Label>Titre</Label>
                  <Input value={page.emptyTitle} onChange={setField('emptyTitle')} />
                </div>
                <div className="md:col-span-2">
                  <Label>Texte</Label>
                  <TextArea value={page.emptyText} onChange={setField('emptyText')} className="min-h-[72px]" />
                </div>
                <div>
                  <Label>Bouton — texte</Label>
                  <Input value={page.emptyCta} onChange={setField('emptyCta')} />
                </div>
                <div>
                  <Label>Bouton — lien</Label>
                  <Input value={page.emptyCtaLink} onChange={setField('emptyCtaLink')} placeholder="/produits" />
                </div>
              </div>
            </SectionCard>
          </>
        )}

        {active === 'connexion' && (
          <SectionCard icon="login" title="Connexion & inscription" hint="Grande image à droite du formulaire (sur ordinateur) et encart de la page de connexion.">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <ImageField label="Image" value={page.imageUrl} onChange={setField('imageUrl')} />
              <div className="space-y-5">
                <div>
                  <Label>Encart — titre</Label>
                  <Input value={page.cardTitle} onChange={setField('cardTitle')} />
                </div>
                <div>
                  <Label>Encart — texte</Label>
                  <TextArea value={page.cardText} onChange={setField('cardText')} />
                  <Hint>Titre et texte vides : l’encart est masqué.</Hint>
                </div>
              </div>
            </div>
          </SectionCard>
        )}

        <footer className="sticky bottom-0 bg-white/90 backdrop-blur-md border-t border-slate-200 flex items-center justify-between gap-4 px-0 py-4 z-20">
          <button type="button" onClick={resetPage} className="text-xs font-bold text-slate-500 hover:text-slate-700">
            Rétablir les textes par défaut
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-8 py-2.5 text-xs font-bold text-white bg-btn hover:bg-btn-dark rounded-xl shadow-lg shadow-btn/20 transition-all disabled:opacity-50"
          >
            {saving ? 'Enregistrement…' : dirtyKeys.length > 1 ? `Enregistrer ${dirtyKeys.length} pages` : 'Enregistrer les modifications'}
          </button>
        </footer>
      </div>

      <div className="col-span-12 lg:col-span-5 lg:sticky lg:top-6">
        <FoPreviewPanel
          title={`Aperçu — ${meta.label}`}
          footer={<p className="text-[10px] text-slate-400 mt-3">Aperçu en temps réel de vos modifications non enregistrées.</p>}
        >
          <FoPagePreview pageKey={active} page={page} url={meta.url} />
        </FoPreviewPanel>
      </div>
    </div>
  )
}
