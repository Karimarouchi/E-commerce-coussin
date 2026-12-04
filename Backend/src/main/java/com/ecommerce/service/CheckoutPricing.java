package com.ecommerce.service;

import com.ecommerce.entity.Product;
import com.ecommerce.entity.ProductVariant;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Prix de vente calculé côté serveur — le navigateur n'est jamais cru sur parole.
 * Mêmes règles que la fiche produit : prix de la variante (couleur / taille) s'il existe,
 * sinon prix de base, moins la remise produit si la promotion est en cours.
 */
public final class CheckoutPricing {

    private CheckoutPricing() {
    }

    /** Le produit peut-il être commandé (publié et visible sur le site) ? */
    public static boolean isPurchasable(Product p) {
        return p != null && "actif".equalsIgnoreCase(p.getStatut()) && p.isVisibleSite();
    }

    /** Promotion produit réellement active aujourd'hui. */
    public static boolean promoActive(Product p) {
        if (!p.isPromoActive() || p.getPromoPrice() <= 0 || p.getSalePrice() <= 0 || p.getPromoPrice() >= p.getSalePrice()) {
            return false;
        }
        LocalDate today = LocalDate.now();
        if (p.getPromoStart() != null && today.isBefore(p.getPromoStart())) return false;
        return p.getPromoEnd() == null || !today.isAfter(p.getPromoEnd());
    }

    /**
     * Prix unitaire TTC pour la couleur / taille demandées.
     *
     * @throws IllegalArgumentException si la couleur ou la taille n'existe pas, ou si le produit n'a pas de prix.
     */
    public static double unitPrice(Product p, String color, String size) {
        boolean standardColor = isStandard(color);
        boolean standardSize = isStandard(size);

        ProductVariant match = null;
        for (ProductVariant v : p.getVariants()) {
            String[] parts = split(v.getLabel());
            String vColor = parts[0];
            String vSize = parts[1];
            boolean sizeOk = standardSize
                    ? vSize.isEmpty()
                    : (!vSize.isEmpty() && norm(vSize).equals(norm(size)))
                      // variante sans taille (« Ivoire ») choisie depuis la carte produit
                      || (vSize.isEmpty() && norm(vColor).equals(norm(size)));
            boolean colorOk = standardColor || vSize.isEmpty() || vColor.equalsIgnoreCase(color.trim());
            if (sizeOk && colorOk) {
                match = v;
                break;
            }
        }

        if (match == null) {
            // Pas de variante exacte : la combinaison doit tout de même exister dans le catalogue.
            if (!standardSize && !allowedSizes(p).contains(norm(size))) {
                throw new IllegalArgumentException("La taille « " + size + " » n'existe pas pour " + p.getNom() + ".");
            }
            Set<String> colors = allowedColors(p);
            if (!standardColor && !colors.isEmpty() && !colors.contains(color.trim().toLowerCase(Locale.ROOT))) {
                throw new IllegalArgumentException("La couleur « " + color + " » n'existe pas pour " + p.getNom() + ".");
            }
        }

        double base = match != null && match.getPrice() > 0 ? match.getPrice() : p.getSalePrice();
        double discount = promoActive(p) ? p.getSalePrice() - p.getPromoPrice() : 0.0;
        double price = WalletService.money(Math.max(0.0, base - discount));
        if (price <= 0) {
            throw new IllegalArgumentException(p.getNom() + " est en prix sur demande : contactez-nous pour le commander.");
        }
        return price;
    }

    /** Image d'article : une image du produit, jamais une URL arbitraire envoyée par le navigateur. */
    public static String safeImage(Product p, String requested) {
        if (requested != null && !requested.isBlank() && requested.length() <= 2048
                && (requested.startsWith("https://") || requested.startsWith("http://"))) {
            boolean known = requested.equals(p.getImageUrl())
                    || (p.getColorImages() != null && p.getColorImages().contains(requested));
            if (known) return requested;
        }
        return p.getImageUrl();
    }

    // ── helpers ──

    private static boolean isStandard(String value) {
        return value == null || value.isBlank() || "standard".equalsIgnoreCase(value.trim());
    }

    /** « Couleur - 45x45 » → [couleur, taille] (taille vide si absente). */
    private static String[] split(String label) {
        String l = label == null ? "" : label;
        int idx = l.indexOf(" - ");
        if (idx < 0) return new String[]{l.trim(), ""};
        return new String[]{l.substring(0, idx).trim(), l.substring(idx + 3).trim()};
    }

    /** « 45 × 45 cm » et « 45x45 » sont la même taille. */
    static String norm(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT)
                .replace('×', 'x').replace('*', 'x')
                .replaceAll("\\s+", "").replace("cm", "");
    }

    private static Set<String> allowedSizes(Product p) {
        Set<String> sizes = new HashSet<>();
        if (p.getSizes() != null) {
            for (String s : p.getSizes().split(",")) if (!s.isBlank()) sizes.add(norm(s));
        }
        if (p.getDimensionLength() > 0 && p.getDimensionWidth() > 0) {
            sizes.add(norm(fmt(p.getDimensionLength()) + "x" + fmt(p.getDimensionWidth())));
        }
        for (ProductVariant v : p.getVariants()) {
            String[] parts = split(v.getLabel());
            sizes.add(norm(parts[1].isEmpty() ? parts[0] : parts[1]));
        }
        sizes.remove("");
        return sizes;
    }

    private static Set<String> allowedColors(Product p) {
        Set<String> colors = new HashSet<>();
        if (p.getColors() != null) {
            for (String c : p.getColors().split(",")) if (!c.isBlank()) colors.add(c.trim().toLowerCase(Locale.ROOT));
        }
        for (ProductVariant v : p.getVariants()) {
            String[] parts = split(v.getLabel());
            if (!parts[1].isEmpty()) colors.add(parts[0].toLowerCase(Locale.ROOT));
        }
        return colors;
    }

    private static String fmt(double d) {
        return d == Math.floor(d) ? String.valueOf((long) d) : String.valueOf(d);
    }
}
