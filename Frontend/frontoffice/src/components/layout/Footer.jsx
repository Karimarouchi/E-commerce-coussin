import { Link } from 'react-router-dom'
import { useState } from 'react'
import { useFoAppearance } from '../../context/AppearanceContext'
import { useHomeContent } from '../../context/HomeContentContext'

export default function Footer() {
  const { brandName, slogan, phone, email } = useFoAppearance()
  const { content } = useHomeContent()
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterDone, setNewsletterDone] = useState(false)

  const name = String(brandName || '').trim()
  const tagline = String(slogan || '').trim()
  const contactEmail = String(email || '').trim()
  const contactPhone = String(phone || '').trim()
  const showNewsletter = Boolean(
    String(content?.newsletterTitle || '').trim() || String(content?.newsletterSubtitle || '').trim(),
  )

  return (
    <footer className="w-full bg-surface-container-low text-on-surface-variant pt-space-xl pb-space-lg shadow-[0_-1px_12px_rgba(43,33,30,0.02)]">
      <div className="max-w-[1440px] mx-auto px-gutter-mobile lg:px-margin">
        {showNewsletter && (
          <div id="newsletter" className="bg-surface-container-high/60 rounded-xl p-space-lg lg:p-space-xl mb-space-xl flex flex-col lg:flex-row lg:items-center justify-between gap-space-lg">
            <div className="max-w-xl">
              {content.newsletterTitle && (
                <h3 className="font-headline-md text-headline-md text-primary mt-space-xs mb-space-sm">
                  {content.newsletterTitle}
                </h3>
              )}
              {content.newsletterSubtitle && (
                <p className="font-body-sm text-body-sm text-on-surface-variant">{content.newsletterSubtitle}</p>
              )}
            </div>
            <form
              className="flex w-full lg:w-auto max-w-md gap-space-sm"
              onSubmit={(e) => {
                e.preventDefault()
                setNewsletterEmail('')
                setNewsletterDone(true)
              }}
            >
              <input
                className="flex-1 bg-surface-container-lowest text-on-surface px-space-md py-space-sm rounded font-body-sm text-body-sm outline-none placeholder:text-outline-variant focus:ring-1 focus:ring-primary-container"
                placeholder={content.newsletterPlaceholder || 'Votre adresse email...'}
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                required
              />
              <button
                className="px-space-lg py-space-sm bg-primary-container text-on-primary font-label-lg text-label-lg uppercase rounded tracking-wider hover:bg-primary transition-colors whitespace-nowrap"
                type="submit"
              >
                {content.newsletterButtonText || "S'inscrire"}
              </button>
            </form>
            {newsletterDone && (
              <p className="font-body-sm text-body-sm text-primary">Merci, vous êtes bien inscrit.</p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-lg pb-space-xl">
          {(name || tagline) && (
            <div className="space-y-space-sm">
              {name && <h4 className="font-headline-sm text-headline-sm text-on-surface">{name}</h4>}
              {tagline && (
                <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">{tagline}</p>
              )}
            </div>
          )}
          <div className="space-y-space-sm">
            <h4 className="font-label-lg text-label-lg uppercase tracking-wider text-on-surface">Collections</h4>
            <ul className="space-y-space-xs font-body-sm text-body-sm">
              <li>
                <Link className="hover:text-on-surface transition-colors" to="/produits">
                  Tous les produits
                </Link>
              </li>
            </ul>
          </div>
          {(contactEmail || contactPhone) && (
            <div className="space-y-space-sm">
              <h4 className="font-label-lg text-label-lg uppercase tracking-wider text-on-surface">Contact</h4>
              <ul className="space-y-space-xs font-body-sm text-body-sm">
                {contactEmail && (
                  <li>
                    <a className="hover:text-on-surface transition-colors" href={`mailto:${contactEmail}`}>
                      {contactEmail}
                    </a>
                  </li>
                )}
                {contactPhone && (
                  <li>
                    <a className="hover:text-on-surface transition-colors" href={`tel:${contactPhone.replace(/\s/g, '')}`}>
                      {contactPhone}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}
          <div className="space-y-space-sm">
            <h4 className="font-label-lg text-label-lg uppercase tracking-wider text-on-surface">
              Service client
            </h4>
            <ul className="space-y-space-xs font-body-sm text-body-sm">
              <li>
                <span className="block">Livraison &amp; retours</span>
              </li>
              <li>
                <span className="block">Paiement sécurisé</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-space-md flex flex-col md:flex-row items-center justify-between gap-space-sm font-body-sm text-body-sm text-on-surface-variant">
          <p>© {new Date().getFullYear()} {name || 'Boutique'}. Tous droits réservés.</p>
        </div>
      </div>
    </footer>
  )
}
