import { useCallback, useEffect, useRef, useState } from 'react'
import { MALOO, useFoAppearance } from '../context/AppearanceContext'

const DURATION = 1400 // ms — durée minimale avant que la barre puisse atteindre 100 %

const CSS = `
  @keyframes ls-rise {
    from { opacity: 0; transform: translateY(10px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes ls-bloom {
    from { opacity: 0; transform: scale(0.9) rotate(-6deg); }
    to   { opacity: 1; transform: scale(1) rotate(0); }
  }
  .ls-overlay {
    position: fixed;
    inset: 0;
    z-index: 9999;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 28px;
    background: #F7F3EC;
    transition: opacity 0.7s ease, visibility 0.7s ease;
  }
  .ls-overlay.fade-out { opacity: 0; visibility: hidden; }
  .ls-mark {
    width: 54px;
    height: auto;
    animation: ls-bloom 1s cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .ls-logo {
    height: 34px;
    width: auto;
    max-width: 200px;
    object-fit: contain;
    animation: ls-rise 1s 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .ls-slogan {
    font-family: var(--fo-font-body);
    font-size: 10px;
    letter-spacing: 0.32em;
    text-transform: uppercase;
    color: #5C544B;
    animation: ls-rise 1s 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .ls-track {
    width: 140px;
    height: 1px;
    background: #D6CCBC;
    overflow: hidden;
    animation: ls-rise 1s 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .ls-fill { height: 100%; background: #803407; transition: width 0.12s linear; }
`

export default function LoadingScreen({ onComplete, dataReady = false }) {
  const { brandName, slogan, logoMain } = useFoAppearance()
  const [progress, setProgress] = useState(0)
  const [fadeOut, setFadeOut] = useState(false)
  const progressRef = useRef(0)
  const completedRef = useRef(false)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const complete = useCallback(() => {
    if (completedRef.current) return
    completedRef.current = true
    setTimeout(() => {
      setFadeOut(true)
      setTimeout(() => onCompleteRef.current?.(), 700)
    }, 200)
  }, [])

  // Phase 1 : remplir jusqu'à 85 % sur DURATION ms minimum, puis attendre les données.
  useEffect(() => {
    const start = Date.now()
    let rafId
    const tick = () => {
      const p = Math.min(85, ((Date.now() - start) / DURATION) * 85)
      progressRef.current = p
      setProgress(p)
      if (p < 85) rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [])

  // Filet de sécurité : l'écran ne doit jamais masquer la page indéfiniment
  // (onglet en arrière-plan qui suspend requestAnimationFrame, API lente…).
  useEffect(() => {
    const timer = setTimeout(() => {
      progressRef.current = 100
      setProgress(100)
      complete()
    }, 8000)
    return () => clearTimeout(timer)
  }, [complete])

  // Phase 2 : données prêtes → 85 → 100 % en 350 ms puis fermeture.
  useEffect(() => {
    if (!dataReady) return
    const startP = progressRef.current
    const RUSH = 350
    const start = Date.now()
    let rafId
    const rush = () => {
      const t = Math.min(1, (Date.now() - start) / RUSH)
      const p = startP + (100 - startP) * t
      progressRef.current = p
      setProgress(p)
      if (t < 1) rafId = requestAnimationFrame(rush)
      else complete()
    }
    rafId = requestAnimationFrame(rush)
    return () => cancelAnimationFrame(rafId)
  }, [dataReady, complete])

  const brand = brandName || MALOO.brandName

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className={`ls-overlay${fadeOut ? ' fade-out' : ''}`} role="status" aria-label={`Chargement — ${brand}`}>
        <img src={MALOO.markRust} alt="" className="ls-mark" />
        <img src={logoMain || MALOO.wordmarkDark} alt={brand} className="ls-logo" />
        <p className="ls-slogan">{slogan || MALOO.slogan}</p>
        <div className="ls-track">
          <div className="ls-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </>
  )
}
