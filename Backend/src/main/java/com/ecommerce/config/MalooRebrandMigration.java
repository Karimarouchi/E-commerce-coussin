package com.ecommerce.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import static com.ecommerce.service.AppearanceService.*;

/**
 * One-way, idempotent move from the old demo identity ("Maison Terra",
 * cushions + mirrors) to Maloo, a cushion-only shop.
 *
 * Every statement only rewrites values that still equal what the old
 * seeder wrote, so anything an admin has customised is left untouched,
 * and running it again changes nothing.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class MalooRebrandMigration {

    // ── Catalogue imagery (verified Unsplash photos) ──────────────────
    public static final String IMG_HERO = unsplash("1618221195710-dd6b41faaea6", 1800);
    public static final String IMG_EDITORIAL = unsplash("1631679706909-1844bbd07221", 1600);
    public static final String IMG_LOOK = unsplash("1616486338812-3dadae4b4ace", 1800);
    /** Short-lived look image (shows third-party logos on the cushions). */
    private static final String INTERIM_IMG_LOOK = unsplash("1556228453-efd6c1ff04f6", 1800);
    public static final String IMG_CATEGORY_SALON = unsplash("1583847268964-b28dc8f51f92", 1400);
    public static final String IMG_LIN_TERRA = unsplash("1616627561950-9f746e330187", 1200);
    // Neutral, warm product shots in the spirit of the reference mockup.
    public static final String IMG_BOUCLE_ECRU = unsplash("1657815113945-dc197374f731", 1200);
    public static final String IMG_VELOURS_BRIQUE = unsplash("1684279926681-ec8088a121c6", 1200);
    public static final String IMG_COTELE_SABLE = unsplash("1617597193786-a3afcf869f23", 1200);
    /** Product shots of the first Maloo version (busy or off-palette backgrounds). */
    private static final String V1_IMG_BOUCLE_ECRU = unsplash("1629949009765-40fc74c9ec21", 1200);
    private static final String V1_IMG_VELOURS_BRIQUE = unsplash("1567016432779-094069958ea5", 1200);
    private static final String V1_IMG_COTELE_SABLE = unsplash("1579656381226-5fc0f0100c3b", 1200);

    // ── Reference layout (TERO mockup): light hero, hands-at-work studio image ──
    /** Coussins sur canapé crème, retourné pour laisser la lumière à gauche, sous le texte. */
    public static final String IMG_HERO_REFERENCE =
            "https://images.unsplash.com/photo-1592789705501-f9ae4278a9c9?auto=format&fit=crop&flip=h&w=2000&q=80";
    /** Mains qui cousent une toile de lin. */
    public static final String IMG_ATELIER = unsplash("1568288796918-03e7d93306bd", 1600);

    public static final String HERO_TITLE = "Façonné à la main.";
    public static final String HERO_SUBTITLE =
            "Des coussins intemporels, confectionnés lentement dans notre atelier. Des matières naturelles, pensées pour le quotidien.";
    public static final String HERO_EYEBROW = "Coussins pour une maison apaisée";
    public static final String HERO_WORDS = "Formes douces, jours clairs";
    public static final String PRODUCTS_EYEBROW = "Pièces choisies";
    public static final String ATELIER_EYEBROW = "Notre atelier";
    public static final String ATELIER_TITLE = "Des pièces de caractère.";
    public static final String ATELIER_BODY =
            "Chaque coussin est coupé et cousu à la main dans notre atelier, où les matières naturelles et un rythme plus lent inspirent une façon plus douce d'habiter.";
    public static final String ATELIER_WORDS = "Mains, Matière, Atelier, Temps";

    /** Images written by the old seeder that no longer resolve (HTTP 404) or show the wrong product. */
    private static final String OLD_IMG_COUSSIN_1 = unsplash("1578500494198-24279e54d14c", 1200);
    private static final String OLD_IMG_COUSSIN_2 = unsplash("1615874959474-d391514b3ba8", 1200);
    private static final String OLD_IMG_COUSSIN_4 = unsplash("1555041469-a586c61ea9bc", 1200);
    private static final String OLD_IMG_HERO = unsplash("1615874959474-d391514b3ba8", 1600);
    private static final String OLD_IMG_LOOK = unsplash("1618221195710-dd6b41faaea6", 1600);

    private static final String[] LEGACY_MIRROR_SLUGS = {
            "miroir-arche-solis", "miroir-ondule-laiton", "miroir-organique-alba", "miroir-biseaute-provence",
    };

    private final JdbcTemplate jdbc;

    public static String unsplash(String id, int width) {
        return "https://images.unsplash.com/photo-" + id + "?auto=format&fit=crop&w=" + width + "&q=80";
    }

    public void run() {
        try {
            int changed = 0;
            changed += migrateAppearance();
            changed += migrateHomeContent();
            changed += migrateBanners();
            changed += migrateImages();
            changed += migrateCushionProducts();
            changed += retireMirrors();
            changed += migrateToReferenceLayout();
            changed += manualCollectionsOnly();
            if (changed > 0) {
                log.info("Migration Maloo : {} valeur(s) de démo mises à jour.", changed);
            }
        } catch (Exception e) {
            log.warn("Migration Maloo ignorée : {}", e.getMessage());
        }
    }

    // ── Collections : le type « automatique » a été retiré ─────────────
    /** Toutes les collections sont manuelles : leurs produits sont choisis un par un. */
    private int manualCollectionsOnly() {
        return jdbc.update("UPDATE collections SET type = 'manuel' WHERE type IS DISTINCT FROM 'manuel'");
    }

    // ── Identity & theme ──────────────────────────────────────────────
    private int migrateAppearance() {
        int n = 0;
        n += jdbc.update("""
                UPDATE appearance_settings
                   SET primary_color = ?, secondary_color = ?, button_color = ?, button_hover_color = ?,
                       button_text_color = ?, badge_color = ?, font_primary = ?, font_secondary = ?,
                       font_button = ?, font_badge = ?, border_radius = 2
                 WHERE scope = 'frontoffice'
                   AND UPPER(COALESCE(primary_color, '')) IN ('#5E1C08', '#004D40', '#9A4025')
                """,
                MALOO_MIDNIGHT, MALOO_RUST, MALOO_RUST, MALOO_MIDNIGHT,
                MALOO_IVORY, MALOO_OLIVE, MALOO_FONT_HEADLINE, MALOO_FONT_BODY,
                MALOO_FONT_BODY, MALOO_FONT_BODY);
        n += jdbc.update("""
                UPDATE appearance_settings
                   SET primary_color = ?, secondary_color = ?, button_color = ?, button_hover_color = ?,
                       button_text_color = ?, sidebar_color = ?, badge_color = ?, font_primary = ?,
                       font_secondary = ?, font_sidebar = ?, font_button = ?, font_badge = ?, border_radius = 8
                 WHERE scope = 'backoffice'
                   AND UPPER(COALESCE(primary_color, '')) = '#004D40'
                """,
                MALOO_RUST, MALOO_TERRACOTTA, MALOO_RUST, MALOO_MIDNIGHT,
                MALOO_IVORY, MALOO_MIDNIGHT, MALOO_OLIVE, MALOO_FONT_BODY,
                MALOO_FONT_BODY, MALOO_FONT_BODY, MALOO_FONT_BODY, MALOO_FONT_BODY);
        n += replace("appearance_settings", "brand_name", "Maison Terra", "Maloo");
        n += jdbc.update("UPDATE appearance_settings SET brand_name = 'Maloo' WHERE scope = 'backoffice' AND brand_name IS NULL");
        n += replace("appearance_settings", "slogan", "Pièces façonnées à la main en atelier", "Furniture & Décor");
        // Placeholder contacts of the old brand: cleared so the shop never links to someone else's account.
        n += replace("appearance_settings", "email", "hello@maisonterra.tn", null);
        n += replace("appearance_settings", "instagram", "https://instagram.com/maisonterra", null);
        n += replace("appearance_settings", "facebook", "https://facebook.com/maisonterra", null);
        return n;
    }

    // ── Home page copy ────────────────────────────────────────────────
    private int migrateHomeContent() {
        int n = 0;
        n += replace("home_content", "promo_bar_text",
                "Livraison offerte dès 120 DT d'achats — Pièces façonnées à la main en atelier",
                "Livraison offerte dès 120 DT — Coussins confectionnés à la main en Tunisie");
        n += replace("home_content", "hero_eyebrow",
                "Nouvelle Édition Automne-Hiver • Fabriqué artisanalement", "Coussins & art de vivre");
        n += replace("home_content", "hero_secondary_cta_text", "Explorer les miroirs", "Notre savoir-faire");
        n += replace("home_content", "hero_secondary_cta_link", "#univers-phares", "#savoir-faire");
        n += replace("home_content", "hero_note_title", "100% Atelier", "Fait main");
        n += replace("home_content", "hero_note_subtitle", "Tunis & Cap Bon", "Confectionné en Tunisie");
        n += replace("home_content", "hero_badge_title", "Matière Brute & Reflet", "Pièce du moment");
        n += replace("home_content", "hero_badge_subtitle", "Arche Solis & Lin Cuit", "Coussin Lin Cuit Terra");
        n += replace("home_content", "hero_pill_title", "Finition", "Matières");
        n += replace("home_content", "hero_pill_text", "Laiton brossé main & lin écologique", "Lin lavé, bouclette & velours");
        n += replace("home_content", "universes_eyebrow", "Harmonies Complémentaires", "Nos univers");
        n += replace("home_content", "universes_title", "Les Deux Univers de l'Atelier", "Trouver le coussin juste");
        n += replace("home_content", "universes_intro",
                "Chaque pièce dialogue avec l'espace. Du tissu feutré capturant la chaleur au verre biseauté qui diffuse la lumière.",
                "Des formes simples, des matières nobles et une palette de terres chaudes, pour habiller le canapé, le lit ou la banquette.");
        n += replace("home_content", "products_eyebrow", "Sélection Emblématique", "Sélection");
        n += replace("home_content", "products_title", "Les Pièces Maîtresses de la Saison", "Les coussins de la saison");
        n += replace("home_content", "look_eyebrow", "Composer l'espace", "Composer le salon");
        n += replace("home_content", "look_image_url", OLD_IMG_LOOK, IMG_LOOK);
        n += replace("home_content", "look_image_url", INTERIM_IMG_LOOK, IMG_LOOK);
        n += replace("home_content", "manifesto_title", "L'atelier, la matière, le temps", "Façonnés lentement, pensés pour durer");
        n += replace("home_content", "manifesto_body",
                "Chaque coussin et chaque miroir passe par la main : coupe, couture, brossage du laiton. Rien n'est accéléré.",
                "Chaque coussin Maloo passe par la main : choix de la toile, coupe, couture, garnissage. Des séries courtes, des finitions soignées et des housses amovibles pour vivre longtemps avec vos pièces.");
        n += jdbc.update("UPDATE home_content SET manifesto_image_url = ? WHERE manifesto_image_url IS NULL AND manifesto_title = ?",
                IMG_EDITORIAL, "Façonnés lentement, pensés pour durer");
        n += replace("home_content", "newsletter_title", "L'édition de l'atelier", "Le journal Maloo");
        n += replace("home_benefits", "text", "Lin lavé, velours et laiton brossé.", "Lin lavé, bouclette et velours de coton.");
        return n;
    }

    // ── Hero banners ──────────────────────────────────────────────────
    private int migrateBanners() {
        int n = 0;
        // Second banner first: its old image becomes the first banner's new one.
        n += jdbc.update("UPDATE banners SET image_url = ? WHERE image_url = ? AND titre = ?",
                IMG_EDITORIAL, OLD_IMG_LOOK, "Pièces façonnées à la main en atelier");
        n += replace("banners", "titre", "Pièces façonnées à la main en atelier", "Matières nobles, formes simples");
        n += replace("banners", "sous_titre",
                "Lin écologique, laiton brossé, séries limitées — livrées partout en Tunisie.",
                "Lin lavé, velours côtelé, séries limitées — livrés partout en Tunisie.");
        n += replace("banners", "image_url", OLD_IMG_HERO, IMG_HERO);
        n += replace("banners", "titre", "L'Art du Reflet & la Douceur de la Matière", "La douceur, façonnée à la main");
        n += replace("banners", "sous_titre",
                "Collections exclusives de miroirs aux courbes organiques et coussins en lin lavé, conçus pour sublimer vos intérieurs.",
                "Coussins en lin lavé, bouclette et velours, confectionnés en petites séries dans une palette de terres chaudes.");
        return n;
    }

    // ── Dead or mismatched demo images ────────────────────────────────
    private int migrateImages() {
        int n = 0;
        n += replace("categories", "image_url", OLD_IMG_COUSSIN_1, IMG_CATEGORY_SALON);
        n += replace("collections", "image_url", OLD_IMG_COUSSIN_1, IMG_LIN_TERRA);
        n += replace("collections", "banner_url", OLD_IMG_HERO, IMG_HERO);
        n += productImage("coussin-lin-cuit-terra", OLD_IMG_COUSSIN_1, IMG_LIN_TERRA);
        n += productImage("coussin-boucle-ecru", OLD_IMG_COUSSIN_2, IMG_BOUCLE_ECRU);
        n += productImage("coussin-cotele-sable", OLD_IMG_COUSSIN_4, IMG_COTELE_SABLE);
        for (String table : new String[] {"order_items"}) {
            n += replace(table, "image", OLD_IMG_COUSSIN_1, IMG_LIN_TERRA);
            n += replace(table, "image", OLD_IMG_COUSSIN_2, IMG_BOUCLE_ECRU);
        }
        n += replace("return_requests", "product_image", OLD_IMG_COUSSIN_2, IMG_BOUCLE_ECRU);
        return n;
    }

    private int productImage(String slug, String oldUrl, String newUrl) {
        return jdbc.update("UPDATE products SET image_url = ? WHERE slug = ? AND image_url = ?", newUrl, slug, oldUrl);
    }

    // ── Cushion product sheets ────────────────────────────────────────
    private int migrateCushionProducts() {
        int n = 0;
        n += cushion("coussin-lin-cuit-terra", "Terracotta", "100 % lin lavé", "Plumes & duvet", "Zip invisible",
                "Housse lavable à 30 °C, cycle délicat. Séchage à plat, repassage doux sur l'envers.");
        n += cushion("coussin-boucle-ecru", "Écru", "Bouclette 80 % laine, 20 % polyester", "Fibre recyclée", "Zip invisible",
                "Nettoyage à sec recommandé. Brosser délicatement pour raviver la bouclette.");
        n += cushion("coussin-velours-brique", "Brique", "Velours côtelé 100 % coton, envers lin", "Plumes & duvet", "Zip invisible",
                "Lavage à 30 °C sur l'envers. Ne pas sécher en machine.");
        n += cushion("coussin-cotele-sable", "Sable", "Coton côtelé 100 %", "Fibre recyclée", "Rabat enveloppe",
                "Lavable à 30 °C. Séchage à l'air libre, à l'abri du soleil direct.");
        return n;
    }

    /**
     * Fills the cushion sheet of a seeded product and turns its old variant labels
     * ("45 × 45") into the "Couleur - Dimension" format the shop reads.
     */
    private int cushion(String slug, String colorName, String matiere, String garnissage,
                        String fermeture, String entretien) {
        int n = jdbc.update("""
                UPDATE products
                   SET matiere = ?, garnissage = ?, forme = 'Carré', dehoussable = true,
                       fermeture = ?, entretien = ?, utilisation = 'Intérieur'
                 WHERE slug = ? AND matiere IS NULL
                """, matiere, garnissage, fermeture, entretien, slug);
        for (String size : new String[] {"45", "50"}) {
            n += jdbc.update("""
                    UPDATE product_variants SET label = ?
                     WHERE label = ? AND product_id = (SELECT id FROM products WHERE slug = ?)
                    """, colorName + " - " + size + "x" + size, size + " × " + size, slug);
        }
        n += jdbc.update("""
                UPDATE products SET colors = ?
                 WHERE slug = ? AND colors LIKE '#%'
                """, colorName, slug);
        return n;
    }

    // ── Maloo sells cushions only: archive the demo mirrors ───────────
    private int retireMirrors() {
        int n = 0;
        for (String slug : LEGACY_MIRROR_SLUGS) {
            n += jdbc.update("UPDATE products SET statut = 'archive' WHERE slug = ? AND statut = 'actif'", slug);
        }
        n += jdbc.update("""
                UPDATE categories SET statut = 'inactif', vis_menu = false, vis_homepage = false
                 WHERE slug = '/miroirs-organiques' AND statut = 'actif'
                """);
        n += jdbc.update("""
                UPDATE collections SET statut = 'inactive', vis_homepage = false, vis_menu = false
                 WHERE slug = 'laiton-et-lumiere' AND statut = 'active'
                """);
        n += jdbc.update("""
                DELETE FROM home_featured_products
                 WHERE product_id IN (SELECT id FROM products WHERE slug IN (?, ?, ?, ?) AND statut = 'archive')
                """, (Object[]) LEGACY_MIRROR_SLUGS);
        n += jdbc.update("""
                DELETE FROM home_look_hotspots
                 WHERE product_id IN (SELECT id FROM products WHERE slug IN (?, ?, ?, ?) AND statut = 'archive')
                """, (Object[]) LEGACY_MIRROR_SLUGS);
        return n;
    }

    // ── Step 2: the TERO reference layout ─────────────────────────────
    /**
     * Moves the first Maloo version (Cormorant headlines, rust buttons, long
     * hero copy) to the layout of the reference mockup. Same rule as above:
     * only values still equal to the first Maloo seed are rewritten.
     */
    private int migrateToReferenceLayout() {
        int n = 0;
        n += jdbc.update("""
                UPDATE appearance_settings
                   SET secondary_color = ?, button_color = ?, button_hover_color = ?,
                       font_primary = ?, font_button = ?, font_badge = ?, border_radius = 0
                 WHERE scope = 'frontoffice'
                   AND UPPER(COALESCE(primary_color, '')) = ?
                   AND UPPER(COALESCE(button_color, '')) = ?
                   AND UPPER(COALESCE(button_hover_color, '')) = ?
                   AND font_primary IN ('Cormorant Garamond', 'Sackers Gothic')
                """,
                MALOO_TERRACOTTA, MALOO_TERRACOTTA, MALOO_RUST,
                MALOO_FONT_HEADLINE, MALOO_FONT_LABEL, MALOO_FONT_LABEL,
                MALOO_MIDNIGHT, MALOO_RUST, MALOO_MIDNIGHT);

        n += replace("banners", "titre", "La douceur, façonnée à la main", HERO_TITLE);
        n += replace("banners", "sous_titre",
                "Coussins en lin lavé, bouclette et velours, confectionnés en petites séries dans une palette de terres chaudes.",
                HERO_SUBTITLE);
        n += jdbc.update("UPDATE banners SET image_url = ? WHERE image_url = ? AND titre = ?",
                IMG_HERO_REFERENCE, IMG_HERO, HERO_TITLE);

        n += replace("home_content", "hero_eyebrow", "Coussins & art de vivre", HERO_EYEBROW);
        n += replace("home_content", "hero_pill_text", "Lin lavé, bouclette & velours", HERO_WORDS);
        n += replace("home_content", "hero_secondary_cta_link", "#savoir-faire", "#atelier");
        n += replace("home_content", "products_eyebrow", "Sélection", PRODUCTS_EYEBROW);
        n += replace("home_content", "manifesto_caption_title", "Savoir-faire", ATELIER_EYEBROW);
        n += replace("home_content", "manifesto_title", "Façonnés lentement, pensés pour durer", ATELIER_TITLE);
        n += replace("home_content", "manifesto_body",
                "Chaque coussin Maloo passe par la main : choix de la toile, coupe, couture, garnissage. Des séries courtes, des finitions soignées et des housses amovibles pour vivre longtemps avec vos pièces.",
                ATELIER_BODY);
        n += jdbc.update("UPDATE home_content SET manifesto_image_url = ? WHERE manifesto_image_url = ? AND manifesto_title = ?",
                IMG_ATELIER, IMG_EDITORIAL, ATELIER_TITLE);
        n += jdbc.update("UPDATE home_content SET manifesto_caption_text = ? WHERE manifesto_caption_text IS NULL AND manifesto_title = ?",
                ATELIER_WORDS, ATELIER_TITLE);
        n += productImage("coussin-boucle-ecru", V1_IMG_BOUCLE_ECRU, IMG_BOUCLE_ECRU);
        n += productImage("coussin-velours-brique", V1_IMG_VELOURS_BRIQUE, IMG_VELOURS_BRIQUE);
        n += productImage("coussin-cotele-sable", V1_IMG_COTELE_SABLE, IMG_COTELE_SABLE);
        return n;
    }

    private int replace(String table, String column, String oldValue, String newValue) {
        return jdbc.update("UPDATE " + table + " SET " + column + " = ? WHERE " + column + " = ?", newValue, oldValue);
    }
}
