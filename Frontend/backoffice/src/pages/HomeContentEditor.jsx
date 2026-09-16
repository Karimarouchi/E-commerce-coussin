import { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-toastify'
import { homeContentApi } from '../api/homeContentApi'
import { productApi } from '../api/productApi'
import { uploadFileFromPc } from '../utils/uploadFile'
import UploadProgressBar from '../components/ui/UploadProgressBar'
import CustomSelect from '../components/ui/CustomSelect'
import IconPicker from '../components/ui/IconPicker'
import {
  invalidateFoPreviewCache,
  FoPreviewPanel,
  FoHomePreview,
} from '../components/previews/FoShopPreview'

const MAX_FEATURED = 8

const HERO_LINK_PRESETS = [
  { value: '', label: 'Choisir une destination…' },
  { value: '#univers-phares', label: 'Section — Univers' },
  { value: '#selection-saison', label: 'Section — Sélection produits' },
  { value: '#savoir-faire', label: 'Section — Savoir-faire' },
  { value: '#shop-the-look', label: 'Section — Shop the Look' },
  { value: '#reassurance', label: 'Section — Réassurance' },
  { value: '#newsletter', label: 'Section — Newsletter' },
  { value: '/produits', label: 'Page — Tous les produits' },
  { value: '__custom__', label: 'Lien personnalisé…' },
]
const HERO_LINK_KNOWN = new Set(HERO_LINK_PRESETS.map((o) => o.value).filter((v) => v && v !== '__custom__'))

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

function Label({ children }) {
  return (
    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
      {children}
    </label>
  )
}

function Input({ className = '', ...props }) {
  return (
    <input
      className={`w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold focus:ring-2 focus:ring-brand focus:border-brand outline-none transition-all ${className}`}
      {...props}
    />
  )
}

function TextArea({ className = '', ...props }) {
  return (
    <textarea
      className={`w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold focus:ring-2 focus:ring-brand focus:border-brand outline-none transition-all min-h-[96px] resize-y ${className}`}
      {...props}
    />
  )
}

function SectionCard({ icon, title, hint, children }) {
  return (
    <section className="bg-white rounded-custom border border-slate-200 p-6 shadow-sm">
      <div className="flex items-start gap-3 mb-6">
        <span className="material-symbols-outlined text-brand">{icon}</span>
        <div>
          <h3 className="text-lg font-bold text-slate-800 font-heading">{title}</h3>
          {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

function ImageField({ label, value, onChange }) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const processFile = async (file) => {
    if (!file || uploading) return
    setUploading(true)
    setProgress(0)
    try {
      const url = await uploadFileFromPc(file, 'appearance', { onProgress: setProgress })
      if (url) onChange(url)
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  return (
    <div>
      <Label>{label}</Label>
      <div
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          processFile(e.dataTransfer.files?.[0])
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        className={`border-2 border-dashed rounded-xl p-4 text-center ${
          dragging ? 'border-brand bg-brand/5' : 'border-slate-200'
        }`}
      >
        {uploading ? (
          <div className="max-w-[220px] mx-auto py-2">
            <UploadProgressBar progress={progress} />
          </div>
        ) : value ? (
          <div className="space-y-3">
            <img src={value} alt="" className="h-36 w-full object-cover rounded-lg" />
            <div className="flex justify-center gap-2">
              <label className="px-3 py-1.5 text-[10px] font-bold text-white bg-btn rounded-lg cursor-pointer hover:bg-btn-dark">
                Changer
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    processFile(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => onChange('')}
                className="px-3 py-1.5 text-[10px] font-bold text-red-500 border border-red-200 rounded-lg hover:bg-red-50"
              >
                Supprimer
              </button>
            </div>
          </div>
        ) : (
          <label className="block cursor-pointer py-4">
            <span className="material-symbols-outlined text-3xl text-slate-300">add_photo_alternate</span>
            <p className="text-[11px] text-slate-500 mt-2">Glissez-déposez ou cliquez pour ajouter une image</p>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                processFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        )}
      </div>
    </div>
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
  const [hotspotSearch, setHotspotSearch] = useState({ index: null, q: '' })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [data, products] = await Promise.all([
        homeContentApi.get(),
        productApi.getAll().catch(() => []),
      ])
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

  const updateListItem = (key, index, field, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }))
  }

  const addBenefit = () => {
    setForm((prev) => ({
      ...prev,
      benefits: [...prev.benefits, { icon: 'eco', title: '', text: '', caption: '', displayOrder: prev.benefits.length }],
    }))
  }

  const addReassurance = () => {
    setForm((prev) => ({
      ...prev,
      reassurance: [
        ...prev.reassurance,
        { icon: 'local_shipping', title: '', text: '', displayOrder: prev.reassurance.length },
      ],
    }))
  }

  const addFeatured = (product) => {
    setForm((prev) => {
      if (prev.featuredProducts.some((p) => p.id === product.id)) return prev
      if (prev.featuredProducts.length >= MAX_FEATURED) {
        toast.info(`Maximum ${MAX_FEATURED} produits sur l’accueil`)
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

  const placeHotspot = (e) => {
    if (!form.lookImageUrl) return
    const rect = e.currentTarget.getBoundingClientRect()
    const xPercent = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10
    const yPercent = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10
    setForm((prev) => ({
      ...prev,
      lookHotspots: [...prev.lookHotspots, { productId: '', xPercent, yPercent, product: null }],
    }))
  }

  const assignHotspotProduct = (index, product) => {
    setForm((prev) => ({
      ...prev,
      lookHotspots: prev.lookHotspots.map((h, i) =>
        i === index
          ? { ...h, productId: product.id, product, }
          : h,
      ),
    }))
    setHotspotSearch({ index: null, q: '' })
  }

  const handleSave = async () => {
    setSaving(true)
    try {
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
      const saved = await homeContentApi.update(payload)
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
  const hotspotQuery = String(hotspotSearch.q || '').toLowerCase().trim()
  const hotspotMatches = hotspotQuery
    ? allProducts.filter((p) => String(p.nom || '').toLowerCase().includes(hotspotQuery)).slice(0, 8)
    : []

  return (
    <div className="grid grid-cols-12 gap-8 items-start pb-28">

      {/* ════════════ ÉDITEUR ════════════ */}
      <div className="col-span-12 lg:col-span-8 space-y-8">
      <SectionCard
        icon="campaign"
        title="Barre promo"
        hint="Texte au-dessus du header. Laissez vide pour masquer."
      >
        <Label>Texte</Label>
        <Input
          value={form.promoBarText}
          onChange={set('promoBarText')}
          placeholder="Livraison offerte dès 120 DT — Pièces façonnées à la main"
        />
      </SectionCard>

      <SectionCard
        icon="view_quilt"
        title="Hero — textes d’accompagnement"
        hint="Le titre, le sous-titre, l’image et le bouton principal viennent des bannières Accueil. Ces champs complètent le hero (chip, 2e bouton, pastilles)."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Label>Chip au-dessus du titre</Label>
            <Input value={form.heroEyebrow} onChange={set('heroEyebrow')} />
          </div>
          <div>
            <Label>2e bouton — texte</Label>
            <Input value={form.heroSecondaryCtaText} onChange={set('heroSecondaryCtaText')} />
          </div>
          <div>
            <Label>2e bouton — lien</Label>
            <CustomSelect
              value={
                form.heroSecondaryCtaLink && !HERO_LINK_KNOWN.has(form.heroSecondaryCtaLink)
                  ? '__custom__'
                  : (form.heroSecondaryCtaLink || '')
              }
              onChange={(value) => {
                if (value === '__custom__') {
                  setForm((prev) => ({
                    ...prev,
                    heroSecondaryCtaLink: HERO_LINK_KNOWN.has(prev.heroSecondaryCtaLink)
                      ? '/'
                      : (prev.heroSecondaryCtaLink || '/'),
                  }))
                  return
                }
                setForm((prev) => ({ ...prev, heroSecondaryCtaLink: value }))
              }}
              options={HERO_LINK_PRESETS}
            />
            {form.heroSecondaryCtaLink && !HERO_LINK_KNOWN.has(form.heroSecondaryCtaLink) && (
              <Input
                className="mt-2"
                value={form.heroSecondaryCtaLink}
                onChange={set('heroSecondaryCtaLink')}
                placeholder="/produits/coussins-de-salon ou https://…"
              />
            )}
          </div>
          <div>
            <Label>Note atelier — titre</Label>
            <Input value={form.heroNoteTitle} onChange={set('heroNoteTitle')} />
          </div>
          <div>
            <Label>Note atelier — sous-titre</Label>
            <Input value={form.heroNoteSubtitle} onChange={set('heroNoteSubtitle')} />
          </div>
          <div>
            <Label>Badge image — titre</Label>
            <Input value={form.heroBadgeTitle} onChange={set('heroBadgeTitle')} />
          </div>
          <div>
            <Label>Badge image — sous-titre</Label>
            <Input value={form.heroBadgeSubtitle} onChange={set('heroBadgeSubtitle')} />
          </div>
          <div>
            <Label>Pastille flottante — titre</Label>
            <Input value={form.heroPillTitle} onChange={set('heroPillTitle')} />
          </div>
          <div>
            <Label>Pastille flottante — texte</Label>
            <Input value={form.heroPillText} onChange={set('heroPillText')} />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        icon="grid_view"
        title="Univers (2 catégories)"
        hint="Les cartes affichent les catégories marquées Accueil (sinon le menu), maximum 2. Titres de section ci-dessous."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label>Sur-titre</Label>
            <Input value={form.universesEyebrow} onChange={set('universesEyebrow')} />
          </div>
          <div>
            <Label>Titre</Label>
            <Input value={form.universesTitle} onChange={set('universesTitle')} />
          </div>
          <div className="md:col-span-2">
            <Label>Introduction</Label>
            <TextArea value={form.universesIntro} onChange={set('universesIntro')} />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        icon="inventory_2"
        title="Sélection de produits"
        hint={`Choisissez jusqu’à ${MAX_FEATURED} produits visibles sur l’accueil. Section masquée si la liste est vide.`}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <Label>Sur-titre</Label>
            <Input value={form.productsEyebrow} onChange={set('productsEyebrow')} />
          </div>
          <div>
            <Label>Titre</Label>
            <Input value={form.productsTitle} onChange={set('productsTitle')} />
          </div>
        </div>

        <div className="relative mb-4">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400 text-lg">
            search
          </span>
          <input
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            placeholder="Rechercher un produit à ajouter…"
            className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:ring-2 focus:ring-brand focus:border-brand outline-none"
          />
        </div>

        {availableProducts.length > 0 && (
          <div className="mb-4">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              Produits disponibles
            </p>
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
                        {p.categoryNom || ''} {p.salePrice != null ? `· ${p.salePrice} DT` : ''}
                      </p>
                    </div>
                    <span className="material-symbols-outlined text-brand text-lg">add_circle</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {form.featuredProducts.length > 0 ? (
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Sélection ({form.featuredProducts.length}/{MAX_FEATURED})
            </p>
            {form.featuredProducts.map((p, index) => {
              const img = productImage(p)
              return (
                <div key={p.id} className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="w-10 h-10 rounded-lg bg-slate-200 overflow-hidden shrink-0">
                    {img ? <img src={img} alt="" className="w-full h-full object-cover" /> : null}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-800 truncate">{p.nom}</p>
                    <p className="text-[10px] text-slate-500">{p.categoryNom}</p>
                  </div>
                  <button type="button" onClick={() => moveFeatured(index, -1)} className="p-1 text-slate-400 hover:text-brand">
                    <span className="material-symbols-outlined text-base">arrow_upward</span>
                  </button>
                  <button type="button" onClick={() => moveFeatured(index, 1)} className="p-1 text-slate-400 hover:text-brand">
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
                  >
                    <span className="material-symbols-outlined text-base">close</span>
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-400 text-center py-6">Aucun produit mis en avant.</p>
        )}
      </SectionCard>

      <SectionCard
        icon="menu_book"
        title="Savoir-faire"
        hint="Image, titre, texte, citation et cartes. Laissez vide pour masquer la section."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className="space-y-4">
            <div>
              <Label>Sur-titre</Label>
              <Input value={form.manifestoCaptionTitle} onChange={set('manifestoCaptionTitle')} />
            </div>
            <div>
              <Label>Légende image</Label>
              <Input value={form.manifestoCaptionText} onChange={set('manifestoCaptionText')} />
            </div>
            <div>
              <Label>Titre</Label>
              <Input value={form.manifestoTitle} onChange={set('manifestoTitle')} />
            </div>
            <div>
              <Label>Texte</Label>
              <TextArea value={form.manifestoBody} onChange={set('manifestoBody')} />
            </div>
            <div>
              <Label>Citation</Label>
              <TextArea value={form.manifestoQuote} onChange={set('manifestoQuote')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Bouton — texte</Label>
                <Input value={form.manifestoCtaText} onChange={set('manifestoCtaText')} />
              </div>
              <div>
                <Label>Bouton — lien</Label>
                <Input value={form.manifestoCtaLink} onChange={set('manifestoCtaLink')} placeholder="/produits" />
              </div>
            </div>
          </div>
          <ImageField label="Image" value={form.manifestoImageUrl} onChange={set('manifestoImageUrl')} />
        </div>

        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-3">Cartes avantages</p>
        <div className="space-y-4">
          {form.benefits.map((item, index) => (
            <div key={index} className="grid grid-cols-12 gap-3 items-start bg-slate-50 border border-slate-100 rounded-xl p-4">
              <div className="col-span-12 sm:col-span-2">
                <Label>Icône</Label>
                <IconPicker
                  value={item.icon || ''}
                  onChange={(name) => updateListItem('benefits', index, 'icon', name)}
                />
              </div>
              <div className="col-span-12 sm:col-span-3">
                <Label>Titre</Label>
                <Input value={item.title || ''} onChange={(e) => updateListItem('benefits', index, 'title', e.target.value)} />
              </div>
              <div className="col-span-12 sm:col-span-4">
                <Label>Texte</Label>
                <Input value={item.text || ''} onChange={(e) => updateListItem('benefits', index, 'text', e.target.value)} />
              </div>
              <div className="col-span-12 sm:col-span-2">
                <Label>Légende</Label>
                <Input
                  value={item.caption || ''}
                  onChange={(e) => updateListItem('benefits', index, 'caption', e.target.value)}
                />
              </div>
              <div className="col-span-12 sm:col-span-1 flex sm:justify-end sm:pt-6">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, benefits: prev.benefits.filter((_, i) => i !== index) }))
                  }
                  className="text-red-500 hover:bg-red-50 rounded-lg p-2"
                  aria-label="Supprimer"
                >
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={addBenefit}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-brand border border-brand/20 rounded-lg hover:bg-brand/5"
          >
            <span className="material-symbols-outlined text-base">add</span>
            Ajouter un avantage
          </button>
        </div>
      </SectionCard>

      <SectionCard
        icon="pin_drop"
        title="Shop the Look"
        hint="Uploadez la scène, puis cliquez sur l’image pour poser un point. Assignez un produit à chaque point."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <Label>Sur-titre</Label>
            <Input value={form.lookEyebrow} onChange={set('lookEyebrow')} />
          </div>
          <div>
            <Label>Titre</Label>
            <Input value={form.lookTitle} onChange={set('lookTitle')} />
          </div>
        </div>
        <ImageField label="Image de scène" value={form.lookImageUrl} onChange={set('lookImageUrl')} />

        {form.lookImageUrl && (
          <div className="mt-4">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              Cliquez sur l’image pour ajouter un point
            </p>
            <div
              className="relative rounded-xl overflow-hidden border border-slate-200 cursor-crosshair aspect-[21/9] bg-slate-100"
              onClick={placeHotspot}
            >
              <img src={form.lookImageUrl} alt="" className="w-full h-full object-cover pointer-events-none" />
              {form.lookHotspots.map((spot, index) => (
                <span
                  key={index}
                  className="absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand text-white text-[10px] font-bold flex items-center justify-center pointer-events-none"
                  style={{ left: `${spot.xPercent}%`, top: `${spot.yPercent}%` }}
                >
                  {index + 1}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 space-y-3">
          {form.lookHotspots.map((spot, index) => (
            <div key={index} className="grid grid-cols-12 gap-3 items-end bg-slate-50 border border-slate-100 rounded-xl p-4">
              <div className="col-span-12 sm:col-span-2">
                <Label>X %</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={spot.xPercent}
                  onChange={(e) => updateListItem('lookHotspots', index, 'xPercent', e.target.value)}
                />
              </div>
              <div className="col-span-12 sm:col-span-2">
                <Label>Y %</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={spot.yPercent}
                  onChange={(e) => updateListItem('lookHotspots', index, 'yPercent', e.target.value)}
                />
              </div>
              <div className="col-span-12 sm:col-span-7 relative">
                <Label>Produit</Label>
                <Input
                  value={spot.product?.nom || (hotspotSearch.index === index ? hotspotSearch.q : '')}
                  onChange={(e) => {
                    updateListItem('lookHotspots', index, 'product', null)
                    updateListItem('lookHotspots', index, 'productId', '')
                    setHotspotSearch({ index, q: e.target.value })
                  }}
                  placeholder="Rechercher un produit…"
                />
                {hotspotSearch.index === index && hotspotMatches.length > 0 && !spot.product && (
                  <div className="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                    {hotspotMatches.map((p) => (
                      <button
                        type="button"
                        key={p.id}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-brand/5"
                        onClick={() => assignHotspotProduct(index, p)}
                      >
                        {p.nom}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="col-span-12 sm:col-span-1 flex sm:justify-end">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      lookHotspots: prev.lookHotspots.filter((_, i) => i !== index),
                    }))
                  }
                  className="text-red-500 hover:bg-red-50 rounded-lg p-2"
                >
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        icon="verified"
        title="Barre de réassurance"
        hint="4 items recommandés (livraison, retours, atelier…). Masquée si vide."
      >
        <div className="space-y-4">
          {form.reassurance.map((item, index) => (
            <div key={index} className="grid grid-cols-12 gap-3 items-start bg-slate-50 border border-slate-100 rounded-xl p-4">
              <div className="col-span-12 sm:col-span-2">
                <Label>Icône</Label>
                <IconPicker
                  value={item.icon || ''}
                  onChange={(name) => updateListItem('reassurance', index, 'icon', name)}
                />
              </div>
              <div className="col-span-12 sm:col-span-4">
                <Label>Titre</Label>
                <Input value={item.title || ''} onChange={(e) => updateListItem('reassurance', index, 'title', e.target.value)} />
              </div>
              <div className="col-span-12 sm:col-span-5">
                <Label>Texte</Label>
                <Input value={item.text || ''} onChange={(e) => updateListItem('reassurance', index, 'text', e.target.value)} />
              </div>
              <div className="col-span-12 sm:col-span-1 flex sm:justify-end sm:pt-6">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      reassurance: prev.reassurance.filter((_, i) => i !== index),
                    }))
                  }
                  className="text-red-500 hover:bg-red-50 rounded-lg p-2"
                >
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={addReassurance}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-brand border border-brand/20 rounded-lg hover:bg-brand/5"
          >
            <span className="material-symbols-outlined text-base">add</span>
            Ajouter un item
          </button>
        </div>
      </SectionCard>

      <SectionCard
        icon="mail"
        title="Newsletter (pied de page)"
        hint="Laissez le titre vide pour masquer le bloc."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Label>Titre</Label>
            <Input value={form.newsletterTitle} onChange={set('newsletterTitle')} />
          </div>
          <div className="md:col-span-2">
            <Label>Sous-titre</Label>
            <TextArea value={form.newsletterSubtitle} onChange={set('newsletterSubtitle')} />
          </div>
          <div>
            <Label>Placeholder email</Label>
            <Input value={form.newsletterPlaceholder} onChange={set('newsletterPlaceholder')} />
          </div>
          <div>
            <Label>Texte du bouton</Label>
            <Input value={form.newsletterButtonText} onChange={set('newsletterButtonText')} />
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
      <div className="col-span-12 lg:col-span-4 lg:sticky lg:top-6">
        <FoPreviewPanel
          title="Aperçu — Page d’accueil"
          footer={
            <p className="text-[10px] text-slate-400 mt-3 leading-relaxed">
              Aperçu en temps réel. Le titre, le sous-titre, l’image et le bouton principal du hero
              proviennent des <strong className="font-bold">Bannières</strong> (position Accueil) ;
              les univers viennent des <strong className="font-bold">Catégories</strong>.
            </p>
          }
        >
          <FoHomePreview
            content={form}
            featuredProducts={form.featuredProducts}
            hotspots={form.lookHotspots}
          />
        </FoPreviewPanel>
      </div>
    </div>
  )
}
