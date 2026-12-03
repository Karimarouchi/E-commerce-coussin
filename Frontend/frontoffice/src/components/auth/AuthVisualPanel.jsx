import { usePageContent } from '../../context/PageContentContext'

export default function AuthVisualPanel({ mode = 'login', animKey }) {
  // Image et encart : Apparence → Pages → Connexion
  const { page } = usePageContent('connexion')
  const image = String(page.imageUrl || '').trim() || '/auth-login-hero.png'
  const cardTitle = String(page.cardTitle || '').trim()
  const cardText = String(page.cardText || '').trim()
  return (
    <section className="hidden lg:block lg:w-1/2 relative bg-surface-container-high min-h-screen">
      <div
        key={animKey}
        className="absolute inset-0 bg-cover bg-center w-full h-full shadow-[-10px_0_30px_rgba(74,74,74,0.05)] auth-image-enter"
        style={{ backgroundImage: `url(${image})` }}
        role="img"
        aria-label="Coussins artisanaux disposés sur un banc en bois"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-surface/20 to-transparent mix-blend-multiply" />
      </div>

      {mode === 'login' && (cardTitle || cardText) && (
        <div className="absolute bottom-12 right-12 bg-surface/90 backdrop-blur-md p-6 shadow-xl max-w-sm auth-login-card hidden xl:block z-10">
          {cardTitle && <p className="font-headline text-headline-sm text-on-surface mb-2">{cardTitle}</p>}
          {cardText && <p className="font-body text-caption text-on-surface-variant">{cardText}</p>}
        </div>
      )}
    </section>
  )
}
