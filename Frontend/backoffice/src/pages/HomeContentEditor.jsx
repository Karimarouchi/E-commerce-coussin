import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { homeContentApi } from '../api/homeContentApi'
import { productApi } from '../api/productApi'
import { categoryApi } from '../api/categoryApi'
import { pageContentApi } from '../api/pageContentApi'
import { mergePage } from '../utils/pageDefaults'
import { Label, Input, TextArea, SectionCard, ImageField, Hint } from '../components/content/ContentFields'
import CustomSelect from '../components/ui/CustomSelect'
import {
  invalidateFoPreviewCache,
  previewWords,
  useFoPreviewData,
  FoPreviewPanel,
  FoHomePreview,
} from '../components/previews/FoShopPreview'

/*
 * Contenu Accueil — un bloc par section de la page d'accueil (composition TERO) :
 *   Hero · Pièces choisies · Notre atelier.
 * Les anciens champs (univers, shop the look, réassurance, newsletter…)
 * restent dans le formulaire et sont renvoyés tels quels à l'enregistrement,
 * mais la boutique ne les affiche plus : ils ne sont donc plus proposés ici.
 */

const TRANSITION_LABELS = {
  fade: 'Fondu',
  slide: 'Glissement',
  zoom: 'Zoom',
  'ken-burns': 'Ken Burns',
  blur: 'Flou',
}

/** Nombre maximum de produits sur l'accueil (même limite côté serveur). */
const HOME_FEATURED = 12

const LINK_PRESETS = [
  { value: '/produits', label: 'Page — Boutique' },
  { value: '#selection', label: 'Section — Pièces choisies' },
  { value: '#atelier', label: 'Section — Notre atelier' },
  { value: '__custom__', label: 'Lien personnalisé…' },
]
const LINK_KNOWN = new Set(LINK_PRESETS.map((o) => o.value).filter((v) => v !== '__custom__'))

const EMPTY = {
  promoBarText: '',
  heroEyebrow: '',
  heroSecondaryCtaText: '',
  heroSecondaryCtaLink: '',
  heroNoteTitle: '',
  heroNoteSubtitle: '',
  heroBadgeTitle: '',
  heroBadgeSubtitle: '',
  heroPillTitle: '',
  heroPillText: '',
  universesEyebrow: '',
  universesTitle: '',
  universesIntro: '',
  productsEyebrow: '',
  productsTitle: '',
  lookEyebrow: '',
  lookTitle: '',
  lookImageUrl: '',
  manifestoTitle: '',
  manifestoBody: '',
  manifestoQuote: '',
  manifestoCtaText: '',
  manifestoCtaLink: '',
  manifestoImageUrl: '',
  manifestoCaptionTitle: '',
  manifestoCaptionText: '',
  newsletterTitle: '',
  newsletterSubtitle: '',
  newsletterPlaceholder: '',
  newsletterButtonText: '',
  benefits: [],
  reassurance: [],
  featuredProducts: [],
  lookHotspots: [],
}

/** Aperçu des mots empilés tels qu'ils s'afficheront (un mot par ligne). */
function WordsPreview({ value }) {
  const words = previewWords(value)
  if (!words.length) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {words.map((w, i) => (
        <span key={`${w}-${i}`} className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
          {w}
        </span>
      ))}
    </div>
  )
}

function LinkField({ value, onChange }) {
  const custom = Boolean(value) && !LINK_KNOWN.has(value)
  return (
    <>
      <CustomSelect
        value={custom ? '__custom__' : value || '/produits'}
        onChange={(next) => onChange(next === '__custom__' ? (custom ? value : '/') : next)}
        options={LINK_PRESETS}
      />
      {custom && (
        <Input
          className="mt-2"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/produits/coussins-de-salon ou https://…"
        />
      )}
    </>
  )
}

function productImage(p) {
  if (p?.imageUrl) return p.imageUrl
  try {
    const ci = JSON.parse(p?.colorImages || '{}')
    const firstKey = Object.keys(ci)[0]
    return ci[firstKey]?.[0] || null
  } catch {
    return null
  }
}

function normalizeForm(data) {
  const featured =
    Array.isArray(data?.featuredProducts) && data.featuredProducts.length
      ? data.featuredProducts
      : []
  return {
    ...EMPTY,
    ...data,
    benefits: Array.isArray(data?.benefits) ? data.benefits : [],
    reassurance: Array.isArray(data?.reassurance) ? data.reassurance : [],
    featuredProducts: featured,
    lookHotspots: Array.isArray(data?.lookHotspots)
      ? data.lookHotspots.map((h) => ({
          productId: h.productId || h.product?.id || '',
          xPercent: h.xPercent ?? 50,
          yPercent: h.yPercent ?? 50,
          product: h.product || null,
        }))
      : [],
  }
}

export default function HomeContentEditor() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [allProducts, setAllProducts] = useState([])
  const [productSearch, setProductSearch] = useState('')
  // Réglages complémentaires de l'accueil (colonnes, univers) — stockés dans Pages → « accueil »
  const [homePage, setHomePage] = useState(() => mergePage('accueil'))
  const [allCategories, setAllCategories] = useState([])
  const [categorySearch, setCategorySearch] = useState('')
  const { heroBanners = [], promoBanner } = useFoPreviewData()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [data, products, pages, cats] = await Promise.all([
        homeContentApi.get(),
        productApi.getAll().catch(() => []),
        pageContentApi.getAll().catch(() => ({})),
        categoryApi.getAll().catch(() => []),
      ])
      setHomePage(mergePage('accueil', pages?.accueil))
      setAllCategories(
        (Array.isArray(cats) ? cats : cats?.data || []).filter((c) => c && c.nom && String(c.statut || 'actif') === 'actif'),
      )
      const list = (Array.isArray(products) ? products : []).filter(
        (p) => String(p.statut || 'actif').toLowerCase() === 'actif' && p.visibleSite !== false,
      )
      setAllProducts(list)
      const next = normalizeForm(data)
      if (!next.featuredProducts.length && Array.isArray(data?.featuredProductIds)) {
        next.featuredProducts = data.featuredProductIds
          .map((id) => list.find((p) => p.id === id))
          .filter(Boolean)
      }
      setForm(next)
    } catch {
      toast.error('Erreur lors du chargement du contenu accueil')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const set = (field) => (e) => {
    const value = e?.target ? e.target.value : e
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const addFeatured = (product) => {
    setForm((prev) => {
      if (prev.featuredProducts.some((p) => p.id === product.id)) return prev
      if (prev.featuredProducts.length >= HOME_FEATURED) {
        toast.info(`Maximum ${HOME_FEATURED} pièces sur l’accueil`)
        return prev
      }
      return { ...prev, featuredProducts: [...prev.featuredProducts, product] }
    })
  }

  const moveFeatured = (index, dir) => {
    setForm((prev) => {
      const next = [...prev.featuredProducts]
      const target = index + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[index], next[target]] = [next[target], next[index]]
      return { ...prev, featuredProducts: next }
    })
  }

  const setHome = (field) => (e) => {
    const value = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e
    setHomePage((prev) => ({ ...prev, [field]: value }))
  }

  const addCategory = (id) =>
    setHomePage((prev) =>
      prev.categoryIds.map(String).includes(String(id)) ? prev : { ...prev, categoryIds: [...prev.categoryIds, id] },
    )
  const removeCategory = (id) =>
    setHomePage((prev) => ({ ...prev, categoryIds: prev.categoryIds.filter((x) => String(x) !== String(id)) }))
  const moveCategory = (index, dir) =>
    setHomePage((prev) => {
      const next = [...prev.categoryIds]
      const target = index + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[index], next[target]] = [next[target], next[index]]
      return { ...prev, categoryIds: next }
    })

  const handleSave = async () => {
    setSaving(true)
    try {
      // Les champs que la boutique n'affiche plus sont renvoyés tels quels.
      const payload = {
        ...form,
        benefits: form.benefits.map((b, i) => ({
          icon: b.icon || '',
          title: b.title || '',
          text: b.text || '',
          caption: b.caption || '',
          displayOrder: i,
        })),
        reassurance: form.reassurance.map((b, i) => ({
          icon: b.icon || '',
          title: b.title || '',
          text: b.text || '',
          displayOrder: i,
        })),
        featuredProductIds: form.featuredProducts.map((p) => p.id),
        lookHotspots: form.lookHotspots
          .filter((h) => h.productId)
          .map((h, i) => {
            const x = Number(h.xPercent)
            const y = Number(h.yPercent)
            return {
              productId: Number(h.productId),
              xPercent: Number.isFinite(x) ? x : 50,
              yPercent: Number.isFinite(y) ? y : 50,
              displayOrder: i,
            }
          }),
      }
      delete payload.featuredProducts
      const [saved] = await Promise.all([
        homeContentApi.update(payload),
        pageContentApi.save('accueil', {
          productsColumns: Number(homePage.productsColumns) === 4 ? 4 : 3,
          showCategories: Boolean(homePage.showCategories),
          categoriesEyebrow: homePage.categoriesEyebrow || '',
          categoriesTitle: homePage.categoriesTitle || '',
          categoryIds: homePage.categoryIds.map(Number).filter(Number.isFinite),
        }),
      ])
      setForm(normalizeForm(saved))
      invalidateFoPreviewCache()
      toast.success('Contenu accueil enregistré')
    } catch {
      toast.error('Erreur lors de la sauvegarde')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <div className="animate-spin w-8 h-8 border-4 border-brand border-t-transparent rounded-full" />
      </div>
    )
  }

  const selectedIds = new Set(form.featuredProducts.map((p) => p.id))
  const q = productSearch.toLowerCase().trim()
  const availableProducts = allProducts.filter((p) => {
    if (selectedIds.has(p.id)) return false
    if (!q) return true
    return String(p.nom || '').toLowerCase().includes(q)
  })
  const full = form.featuredProducts.length >= HOME_FEATURED

  // Univers : toutes les catégories (et sous-catégories), libellées « Parent › Enfant »
  const catById = new Map(allCategories.map((c) => [String(c.id), c]))
  const catLabel = (c) => {
    const parent = c.parentId != null ? catById.get(String(c.parentId)) : null
    return parent ? `${parent.nom} › ${c.nom}` : c.nom
  }
  const chosenCats = homePage.categoryIds.map((id) => catById.get(String(id))).filter(Boolean)
  const chosenSet = new Set(homePage.categoryIds.map(String))
  const cq = categorySearch.toLowerCase().trim()
  const availableCats = allCategories
    .filter((c) => !chosenSet.has(String(c.id)))
    .filter((c) => !cq || catLabel(c).toLowerCase().includes(cq))
    .sort((a, b) => catLabel(a).localeCompare(catLabel(b), 'fr'))
  const fallbackCats = allCategories.filter((c) => c.visHomepage && c.parentId == null)

  return (
    <div className="grid grid-cols-12 gap-8 items-start pb-28">

      {/* ════════════ ÉDITEUR ════════════ */}
      <div className="col-span-12 lg:col-span-7 space-y-8">

      {/* ── Barre d'annonce ───────────────────────────────────── */}
      <SectionCard
        icon="campaign"
        title="Barre d’annonce"
        hint="Bandeau fin tout en haut du site, sur toutes les pages : code promo, livraison offerte… Laissez vide pour le masquer."
      >
        <Label>Texte</Label>
        <Input
          value={form.promoBarText}
          onChange={set('promoBarText')}
          placeholder="Livraison offerte dès 120 DT — code BIENVENUE : −10 % sur votre première commande"
        />
        <Hint>Le visiteur peut fermer le bandeau ; il réapparaît dès que le texte change.</Hint>
        <div className="mt-5 flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/60">
          <span className="material-symbols-outlined text-slate-400">sell</span>
          <p className="flex-1 min-w-0 text-[12px] text-slate-600">
            {promoBanner ? (
              <>
                Bloc « Offre du moment » affiché sur l’accueil : <strong className="font-bold">{promoBanner.titre}</strong>
              </>
            ) : (
              <>Pour un bloc promo illustré sur l’accueil, créez une bannière en position « Section Promo ».</>
            )}
          </p>
          <Link
            to={promoBanner?.id ? `/bannieres/edit/${promoBanner.id}` : '/bannieres/nouveau'}
            className="shrink-0 px-3 py-1.5 text-[11px] font-bold text-brand border border-brand/20 rounded-lg hover:bg-brand/5"
          >
            {promoBanner ? 'Modifier' : 'Créer'}
          </Link>
        </div>
      </SectionCard>

      {/* ── 1. Hero ───────────────────────────────────────────── */}
      <SectionCard
        icon="view_quilt"
        title="1 · Hero"
        hint="Grande image en haut de l’accueil. Titre, texte, photo et bouton viennent des bannières Accueil actives : elles défilent de la priorité 1 à la dernière, chacune avec sa durée et sa transition."
      >
        <div className="mb-6 rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              {heroBanners.length > 1
                ? `Diaporama — ${heroBanners.length} bannières, par ordre de priorité`
                : 'Bannière affichée'}
            </p>
            <Link to="/bannieres" className="text-[11px] font-bold text-brand hover:underline">
              Gérer les bannières
            </Link>
          </div>
          {heroBanners.length ? (
            heroBanners.map((b, i) => {
              const img = b.imageUrl || b.bannerUrl || b.mobileImageUrl || null
              return (
                <div key={b.id ?? i} className="flex items-center gap-4 px-4 py-3 border-b last:border-b-0 border-slate-100">
                  <span className="w-5 text-center text-xs font-bold text-slate-400">{i + 1}</span>
                  <div className="w-20 h-12 rounded-md bg-slate-200 overflow-hidden shrink-0">
                    {img && <img src={img} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-800 truncate">{b.titre || 'Sans titre'}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Priorité {b.priorite ?? '—'}
                      {heroBanners.length > 1 &&
                        ` · ${Math.max(3, Number(b.dureeSecondes) || 6)} s · transition ${TRANSITION_LABELS[b.animation] || 'Fondu'}`}
                    </p>
                  </div>
                  <Link
                    to={`/bannieres/edit/${b.id}`}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-brand border border-brand/20 rounded-lg hover:bg-brand/5"
                  >
                    Modifier
                  </Link>
                </div>
              )
            })
          ) : (
            <div className="flex items-center justify-between gap-4 px-4 py-4">
              <p className="text-sm text-slate-500">Aucune bannière Accueil active — le hero est masqué.</p>
              <Link
                to="/bannieres/nouveau"
                className="shrink-0 px-3 py-1.5 text-[11px] font-bold text-brand border border-brand/20 rounded-lg hover:bg-brand/5"
              >
                Créer
              </Link>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <Label>Sur-titre</Label>
            <Input value={form.heroEyebrow} onChange={set('heroEyebrow')} placeholder="Coussins pour une maison apaisée" />
            <Hint>Petites capitales au-dessus du titre.</Hint>
          </div>
          <div>
            <Label>Mots empilés (à droite)</Label>
            <Input value={form.heroPillText} onChange={set('heroPillText')} placeholder="Formes douces, jours clairs" />
            <Hint>Un mot par ligne sur le site. Laissez vide pour masquer.</Hint>
            <WordsPreview value={form.heroPillText} />
          </div>
        </div>
      </SectionCard>

      {/* ── 2. Pièces choisies ────────────────────────────────── */}
      <SectionCard
        icon="inventory_2"
        title="2 · Pièces choisies"
        hint={`Les coussins présentés sous le hero, dans cet ordre (jusqu’à ${HOME_FEATURED}). Section masquée si la liste est vide.`}
      >
        <div className="mb-6">
          <Label>Coussins par ligne (ordinateur)</Label>
          <div className="flex gap-2">
            {[3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setHomePage((prev) => ({ ...prev, productsColumns: n }))}
                className={`px-4 py-2 rounded-lg text-sm font-bold border transition-all ${
                  Number(homePage.productsColumns) === n
                    ? 'border-brand bg-brand/10 text-brand'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                {n} par ligne
              </button>
            ))}
          </div>
          <Hint>Sur mobile, les coussins s’affichent par 2.</Hint>
        </div>
        <div className="mb-6 md:max-w-[50%]">
          <Label>Sur-titre</Label>
          <Input value={form.productsEyebrow} onChange={set('productsEyebrow')} placeholder="Pièces choisies" />
        </div>

        {form.featuredProducts.length > 0 ? (
          <div className="space-y-2 mb-6">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Sélection ({form.featuredProducts.length}/{HOME_FEATURED})
            </p>
            {form.featuredProducts.map((p, index) => {
              const img = productImage(p)
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50"
                >
                  <span className="w-5 text-center text-xs font-bold text-slate-400">{index + 1}</span>
                  <div className="w-10 h-10 rounded-lg bg-slate-200 overflow-hidden shrink-0">
                    {img ? <img src={img} alt="" className="w-full h-full object-cover" /> : null}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-800 truncate">{p.nom}</p>
                    <p className="text-[10px] text-slate-500">
                      {p.matiere || p.categoryNom}
                    </p>
                  </div>
                  <button type="button" onClick={() => moveFeatured(index, -1)} className="p-1 text-slate-400 hover:text-brand" aria-label="Monter">
                    <span className="material-symbols-outlined text-base">arrow_upward</span>
                  </button>
                  <button type="button" onClick={() => moveFeatured(index, 1)} className="p-1 text-slate-400 hover:text-brand" aria-label="Descendre">
                    <span className="material-symbols-outlined text-base">arrow_downward</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        featuredProducts: prev.featuredProducts.filter((x) => x.id !== p.id),
                      }))
                    }
                    className="p-1 text-slate-400 hover:text-red-500"
                    aria-label="Retirer"
                  >
                    <span className="material-symbols-outlined text-base">close</span>
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-400 text-center py-6 mb-4 rounded-xl border border-dashed border-slate-200">
            Aucune pièce choisie — la section est masquée.
          </p>
        )}

        {full ? (
          <p className="text-[11px] text-slate-400">
            Sélection complète. Retirez une pièce pour en choisir une autre.
          </p>
        ) : (
          <>
            <div className="relative mb-3">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400 text-lg">
                search
              </span>
              <input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Rechercher un coussin à ajouter…"
                className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:ring-2 focus:ring-brand focus:border-brand outline-none"
              />
            </div>
            {availableProducts.length > 0 ? (
              <div className="max-h-56 overflow-y-auto space-y-1 border border-slate-200 rounded-lg p-2">
                {availableProducts.slice(0, 40).map((p) => {
                  const img = productImage(p)
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => addFeatured(p)}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-brand/5 text-left"
                    >
                      <div className="w-8 h-8 rounded-md bg-slate-200 overflow-hidden shrink-0">
                        {img ? <img src={img} alt="" className="w-full h-full object-cover" /> : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-700 truncate">{p.nom}</p>
                        <p className="text-[10px] text-slate-400">
                          {p.matiere || p.categoryNom || ''} {p.salePrice != null ? `· ${p.salePrice} DT` : ''}
                        </p>
                      </div>
                      <span className="material-symbols-outlined text-brand text-lg">add_circle</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">Aucun produit ne correspond.</p>
            )}
          </>
        )}
      </SectionCard>

      {/* ── Univers (catégories) ──────────────────────────────── */}
      <SectionCard
        icon="category"
        title="2b · Univers (catégories)"
        hint="Facultatif : une rangée de catégories sous les pièces choisies, avec leur image (Catégories → image)."
      >
        <label className="flex items-center gap-3 mb-6 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={Boolean(homePage.showCategories)}
            onChange={setHome('showCategories')}
            className="w-4 h-4 accent-[var(--brand,#803407)]"
          />
          <span className="text-sm font-bold text-slate-700">Afficher les catégories sur l’accueil</span>
        </label>

        {homePage.showCategories && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
              <div>
                <Label>Sur-titre</Label>
                <Input value={homePage.categoriesEyebrow} onChange={setHome('categoriesEyebrow')} placeholder="Nos univers" />
              </div>
              <div>
                <Label>Titre (facultatif)</Label>
                <Input value={homePage.categoriesTitle} onChange={setHome('categoriesTitle')} placeholder="Une pièce pour chaque pièce." />
              </div>
            </div>

            {chosenCats.length > 0 ? (
              <div className="space-y-2 mb-5">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Catégories affichées ({chosenCats.length})
                </p>
                {chosenCats.map((c, index) => (
                  <div key={c.id} className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50">
                    <span className="w-5 text-center text-xs font-bold text-slate-400">{index + 1}</span>
                    <div className="w-10 h-10 rounded-lg bg-slate-200 overflow-hidden shrink-0">
                      {c.imageUrl ? <img src={c.imageUrl} alt="" className="w-full h-full object-cover" /> : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800 truncate">{catLabel(c)}</p>
                      <p className="text-[10px] text-slate-500">
                        {c.parentId != null ? 'Sous-catégorie' : 'Catégorie'}
                        {!c.imageUrl && ' · sans image'}
                      </p>
                    </div>
                    <button type="button" onClick={() => moveCategory(index, -1)} className="p-1 text-slate-400 hover:text-brand" aria-label="Monter">
                      <span className="material-symbols-outlined text-base">arrow_upward</span>
                    </button>
                    <button type="button" onClick={() => moveCategory(index, 1)} className="p-1 text-slate-400 hover:text-brand" aria-label="Descendre">
                      <span className="material-symbols-outlined text-base">arrow_downward</span>
                    </button>
                    <button type="button" onClick={() => removeCategory(c.id)} className="p-1 text-slate-400 hover:text-red-500" aria-label="Retirer">
                      <span className="material-symbols-outlined text-base">close</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-slate-500 mb-5 px-4 py-3 rounded-xl border border-dashed border-slate-200">
                Aucune catégorie choisie : l’accueil affiche celles cochées « Accueil » dans Catégories
                {fallbackCats.length ? ` (${fallbackCats.map((c) => c.nom).join(', ')})` : ' (aucune pour le moment)'}.
              </p>
            )}

            <div className="relative mb-3">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400 text-lg">search</span>
              <input
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                placeholder="Rechercher une catégorie ou sous-catégorie…"
                className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:ring-2 focus:ring-brand focus:border-brand outline-none"
              />
            </div>
            {availableCats.length > 0 ? (
              <div className="max-h-56 overflow-y-auto space-y-1 border border-slate-200 rounded-lg p-2">
                {availableCats.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => addCategory(c.id)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-brand/5 text-left"
                  >
                    <div className="w-8 h-8 rounded-md bg-slate-200 overflow-hidden shrink-0">
                      {c.imageUrl ? <img src={c.imageUrl} alt="" className="w-full h-full object-cover" /> : null}
                    </div>
                    <p className="flex-1 min-w-0 text-sm font-medium text-slate-700 truncate">{catLabel(c)}</p>
                    <span className="material-symbols-outlined text-brand text-lg">add_circle</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                {allCategories.length ? 'Toutes les catégories sont déjà affichées.' : 'Aucune catégorie active.'}
              </p>
            )}
          </>
        )}
      </SectionCard>

      {/* ── 3. Notre atelier ──────────────────────────────────── */}
      <SectionCard
        icon="handyman"
        title="3 · Notre atelier"
        hint="Image à gauche avec des mots empilés, texte et bouton à droite. Ancre : /#atelier (lien « Atelier » du menu)."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-5">
            <div>
              <Label>Sur-titre</Label>
              <Input value={form.manifestoCaptionTitle} onChange={set('manifestoCaptionTitle')} placeholder="Notre atelier" />
            </div>
            <div>
              <Label>Titre</Label>
              <Input value={form.manifestoTitle} onChange={set('manifestoTitle')} placeholder="Des pièces de caractère." />
            </div>
            <div>
              <Label>Texte</Label>
              <TextArea value={form.manifestoBody} onChange={set('manifestoBody')} />
            </div>
            <div className="space-y-5">
              <div>
                <Label>Bouton — texte</Label>
                <Input value={form.manifestoCtaText} onChange={set('manifestoCtaText')} placeholder="Découvrir la collection" />
              </div>
              <div>
                <Label>Bouton — lien</Label>
                <LinkField value={form.manifestoCtaLink} onChange={set('manifestoCtaLink')} />
              </div>
            </div>
          </div>
          <div className="space-y-5">
            <ImageField label="Image" value={form.manifestoImageUrl} onChange={set('manifestoImageUrl')} />
            <div>
              <Label>Mots sur l’image</Label>
              <Input value={form.manifestoCaptionText} onChange={set('manifestoCaptionText')} placeholder="Mains, Matière, Atelier, Temps" />
              <Hint>Empilés en bas à gauche de l’image. Laissez vide pour masquer.</Hint>
              <WordsPreview value={form.manifestoCaptionText} />
            </div>
          </div>
        </div>
      </SectionCard>

      <footer className="sticky bottom-0 bg-white/90 backdrop-blur-md border-t border-slate-200 flex items-center justify-between px-0 py-4 z-20">
        <span className="text-xs text-slate-500 font-medium italic">Contenu Accueil</span>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-8 py-2.5 text-xs font-bold text-white bg-btn hover:bg-btn-dark rounded-xl shadow-lg shadow-btn/20 transition-all disabled:opacity-50"
        >
          {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}
        </button>
      </footer>
      </div>

      {/* ════════════ APERÇU TEMPS RÉEL ════════════ */}
      <div className="col-span-12 lg:col-span-5 lg:sticky lg:top-6">
        <FoPreviewPanel
          title="Aperçu — Page d’accueil"
          footer={
            <p className="text-[10px] text-slate-400 mt-3 leading-relaxed">
              Aperçu en temps réel de vos modifications non enregistrées. Le titre, le texte, la photo et le
              bouton du hero proviennent des <strong className="font-bold">Bannières</strong> (position Accueil).
            </p>
          }
        >
          <FoHomePreview content={form} featuredProducts={form.featuredProducts} homePage={homePage} />
        </FoPreviewPanel>
      </div>
    </div>
  )
}
