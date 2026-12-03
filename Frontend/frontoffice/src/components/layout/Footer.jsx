import { Link } from 'react-router-dom'
import { MALOO, useFoAppearance } from '../../context/AppearanceContext'

/* Footer TERO : une seule ligne claire — logo + signature, liens, réseaux. */

const ICONS = {
  Instagram: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="w-[18px] h-[18px]">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  ),
  Facebook: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-[18px] h-[18px]">
      <path d="M12 2a10 10 0 0 0-1.6 19.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 12 2Z" />
    </svg>
  ),
  WhatsApp: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-[18px] h-[18px]">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3 1 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2 .7 2.8.6.4-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" />
    </svg>
  ),
}

const linkClass = 'text-[15px] tracking-[0.02em] text-on-surface/85 hover:text-on-surface transition-colors'

export default function Footer() {
  const { brandName, slogan, phone, email, instagram, facebook, whatsapp } = useFoAppearance()

  const name = String(brandName || '').trim() || MALOO.brandName
  const tagline = String(slogan || '').trim() || MALOO.slogan
  const contactEmail = String(email || '').trim()
  const contactPhone = String(phone || '').trim()
  const contactHref = contactEmail
    ? `mailto:${contactEmail}`
    : contactPhone
      ? `tel:${contactPhone.replace(/\s/g, '')}`
      : ''
  const whatsappNumber = String(whatsapp || '').replace(/[^\d]/g, '')
  const socials = [
    { label: 'Instagram', href: String(instagram || '').trim(), always: true },
    { label: 'Facebook', href: String(facebook || '').trim(), always: true },
    { label: 'WhatsApp', href: whatsappNumber ? `https://wa.me/${whatsappNumber}` : '', always: false },
  ].filter((s) => s.always || s.href)

  return (
    <footer className="w-full bg-surface border-t border-outline-variant/70">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-20 py-10 lg:py-12 flex flex-col lg:flex-row items-center justify-between gap-8">
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-10">
          <Link to="/" aria-label={`${name} — accueil`}>
            <img src={MALOO.wordmarkDark} alt={name} className="h-[28px] w-auto object-contain" />
          </Link>
          <span className="maloo-eyebrow text-[10px] text-on-surface-variant">{tagline}</span>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-8 sm:gap-10">
          <nav className="flex items-center gap-8 lg:gap-12">
            <Link className={linkClass} to="/produits">
              Boutique
            </Link>
            <Link className={linkClass} to="/#atelier">
              Atelier
            </Link>
            {contactHref && (
              <a className={linkClass} href={contactHref}>
                Contact
              </a>
            )}
          </nav>
          <span className="hidden sm:block w-px h-8 bg-outline-variant" aria-hidden="true" />
          <div className="flex items-center gap-6 text-on-surface">
            {socials.map((s) =>
              s.href ? (
                <a key={s.label} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label} className="hover:opacity-60 transition-opacity">
                  {ICONS[s.label]}
                </a>
              ) : (
                <span key={s.label} aria-label={`${s.label} (bientôt)`} title={`${s.label} — à renseigner dans Apparence`} className="opacity-90">
                  {ICONS[s.label]}
                </span>
              ),
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}
