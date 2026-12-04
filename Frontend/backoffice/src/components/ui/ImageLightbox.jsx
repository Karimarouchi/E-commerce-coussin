import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/*
 * Visionneuse plein écran pour inspecter une image (preuves de retour, etc.).
 * Zoom : molette, double-clic, boutons +/−, touches + − 0. Déplacement : glisser.
 * Navigation : flèches ← →, miniatures. Rotation (photos prises de travers), téléchargement.
 */

const MIN = 1
const MAX = 6

function Tool({ icon, label, onClick, disabled, active }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`w-10 h-10 inline-flex items-center justify-center rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none ${
        active ? 'bg-white text-slate-900' : 'text-white/80 hover:text-white hover:bg-white/10'
      }`}
    >
      <span className="material-symbols-outlined text-[20px]">{icon}</span>
    </button>
  )
}

export default function ImageLightbox({ images, index = 0, onClose, title }) {
  const list = (images || []).filter((i) => i?.src)
  const [current, setCurrent] = useState(Math.min(index, Math.max(0, list.length - 1)))
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [rotation, setRotation] = useState(0)
  const [natural, setNatural] = useState(null)
  const drag = useRef(null)
  const stage = useRef(null)

  const image = list[current]

  const reset = useCallback(() => {
    setScale(1)
    setOffset({ x: 0, y: 0 })
  }, [])

  const go = useCallback(
    (step) => {
      if (list.length < 2) return
      setCurrent((c) => (c + step + list.length) % list.length)
      setRotation(0)
      setNatural(null)
      reset()
    },
    [list.length, reset],
  )

  const zoomTo = useCallback((next, origin) => {
    setScale((prev) => {
      const s = Math.min(MAX, Math.max(MIN, next(prev)))
      if (s === 1) setOffset({ x: 0, y: 0 })
      else if (origin && stage.current) {
        // Zoom vers le point visé : on garde ce point sous le curseur.
        const r = stage.current.getBoundingClientRect()
        const px = origin.x - (r.left + r.width / 2)
        const py = origin.y - (r.top + r.height / 2)
        setOffset((o) => ({ x: px - ((px - o.x) * s) / prev, y: py - ((py - o.y) * s) / prev }))
      }
      return s
    })
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === '+' || e.key === '=') zoomTo((s) => s * 1.4)
      else if (e.key === '-') zoomTo((s) => s / 1.4)
      else if (e.key === '0') reset()
      else if (e.key.toLowerCase() === 'r') setRotation((r) => (r + 90) % 360)
    }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [go, zoomTo, reset, onClose])

  // La molette doit pouvoir empêcher le défilement : écouteur non passif.
  useEffect(() => {
    const el = stage.current
    if (!el) return undefined
    const onWheel = (e) => {
      e.preventDefault()
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15
      zoomTo((s) => s * factor, { x: e.clientX, y: e.clientY })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomTo])

  if (!image) return null

  const onPointerDown = (e) => {
    if (scale <= 1) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX - offset.x, y: e.clientY - offset.y }
  }
  const onPointerMove = (e) => {
    if (!drag.current) return
    setOffset({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })
  }
  const onPointerUp = () => {
    drag.current = null
  }

  const download = () => {
    // Seulement des images (data:image/… ou http(s)) : jamais javascript: ou autre schéma
    const src = String(image?.src || '')
    if (!/^(https?:\/\/|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(src)) return
    const a = document.createElement('a')
    a.href = image.src
    a.download = `${(image.label || 'image').replace(/\s+/g, '-').toLowerCase()}`
    a.target = '_blank'
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  return createPortal(
    <div className="fixed inset-0 z-[9000] bg-[#0b0b0b]/95 backdrop-blur-sm flex flex-col text-white select-none" role="dialog" aria-modal="true" aria-label={title || 'Visionneuse'}>
      {/* Barre du haut */}
      <div className="flex items-center gap-3 px-4 sm:px-6 h-16 shrink-0 border-b border-white/10">
        <div className="min-w-0 flex-1">
          {title && <p className="text-[11px] uppercase tracking-[0.2em] text-white/50 truncate">{title}</p>}
          <p className="text-sm font-medium truncate">
            {image.label || `Image ${current + 1}`}
            {list.length > 1 && <span className="text-white/50 font-normal"> · {current + 1} / {list.length}</span>}
            {natural && <span className="text-white/40 font-normal"> · {natural.w} × {natural.h}px</span>}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Tool icon="zoom_out" label="Dézoomer (−)" onClick={() => zoomTo((s) => s / 1.4)} disabled={scale <= MIN} />
          <button
            type="button"
            onClick={reset}
            title="Ajuster à l'écran (0)"
            className="min-w-[56px] h-10 px-2 rounded-lg text-xs font-semibold tabular-nums text-white/80 hover:bg-white/10"
          >
            {Math.round(scale * 100)}%
          </button>
          <Tool icon="zoom_in" label="Zoomer (+)" onClick={() => zoomTo((s) => s * 1.4)} disabled={scale >= MAX} />
          <span className="w-px h-6 bg-white/15 mx-1" />
          <Tool icon="rotate_right" label="Pivoter (R)" onClick={() => setRotation((r) => (r + 90) % 360)} />
          <Tool icon="download" label="Télécharger" onClick={download} />
          <span className="w-px h-6 bg-white/15 mx-1" />
          <Tool icon="close" label="Fermer (Échap)" onClick={onClose} />
        </div>
      </div>

      {/* Image */}
      <div
        ref={stage}
        className={`relative flex-1 overflow-hidden ${scale > 1 ? (drag.current ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'}`}
        onClick={(e) => e.target === e.currentTarget && scale === 1 && onClose?.()}
        onDoubleClick={(e) => (scale > 1 ? reset() : zoomTo(() => 2.5, { x: e.clientX, y: e.clientY }))}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <img
          key={image.src}
          src={image.src}
          alt={image.label || ''}
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="absolute inset-0 m-auto max-w-[calc(100%-48px)] max-h-[calc(100%-48px)] object-contain shadow-2xl"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale}) rotate(${rotation}deg)`,
            transition: drag.current ? 'none' : 'transform 180ms ease-out',
          }}
        />

        {list.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center"
              aria-label="Image précédente"
            >
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center"
              aria-label="Image suivante"
            >
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          </>
        )}

        <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] text-white/40 whitespace-nowrap hidden sm:block">
          Molette ou double-clic pour zoomer · glisser pour déplacer · ← → pour naviguer
        </p>
      </div>

      {/* Miniatures */}
      {list.length > 1 && (
        <div className="shrink-0 flex justify-center gap-2 p-3 border-t border-white/10">
          {list.map((img, i) => (
            <button
              key={img.src + i}
              type="button"
              onClick={() => {
                setCurrent(i)
                setRotation(0)
                setNatural(null)
                reset()
              }}
              className={`w-14 h-14 rounded-md overflow-hidden ring-2 transition ${i === current ? 'ring-white' : 'ring-transparent opacity-50 hover:opacity-90'}`}
              aria-label={img.label || `Image ${i + 1}`}
            >
              <img src={img.src} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  )
}
