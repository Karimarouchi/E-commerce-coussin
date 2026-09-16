package com.ecommerce.config;

import com.ecommerce.entity.*;
import com.ecommerce.enums.AccountStatus;
import com.ecommerce.enums.BannerAudience;
import com.ecommerce.enums.BannerPosition;
import com.ecommerce.enums.BannerStatut;
import com.ecommerce.enums.Gender;
import com.ecommerce.enums.OrderStatus;
import com.ecommerce.enums.PaymentMethod;
import com.ecommerce.enums.ReturnStatus;
import com.ecommerce.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class CatalogSeeder {

    private static final String DEMO_CLIENT_PASSWORD = "Client@123456";

    private static final String IMG_COUSSIN_1 =
            "https://images.unsplash.com/photo-1578500494198-24279e54d14c?auto=format&fit=crop&w=1200&q=80";
    private static final String IMG_COUSSIN_2 =
            "https://images.unsplash.com/photo-1615874959474-d391514b3ba8?auto=format&fit=crop&w=1200&q=80";
    private static final String IMG_COUSSIN_3 =
            "https://images.unsplash.com/photo-1567016432779-094069958ea5?auto=format&fit=crop&w=1200&q=80";
    private static final String IMG_COUSSIN_4 =
            "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1200&q=80";
    private static final String IMG_MIROIR_1 =
            "https://images.unsplash.com/photo-1616046229478-9901c5536a45?auto=format&fit=crop&w=1200&q=80";
    private static final String IMG_MIROIR_2 =
            "https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=1200&q=80";
    private static final String IMG_MIROIR_3 =
            "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80";
    private static final String IMG_MIROIR_4 =
            "https://images.unsplash.com/photo-1615876234886-fd9a39fda97f?auto=format&fit=crop&w=1200&q=80";
    private static final String IMG_LOOK =
            "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=80";
    private static final String IMG_HERO =
            "https://images.unsplash.com/photo-1615874959474-d391514b3ba8?auto=format&fit=crop&w=1600&q=80";

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final HomeContentRepository homeContentRepository;
    private final CollectionRepository collectionRepository;
    private final BannerRepository bannerRepository;
    private final CouponRepository couponRepository;
    private final DiscountRepository discountRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final SegmentRepository segmentRepository;
    private final OrderRepository orderRepository;
    private final ReviewRepository reviewRepository;
    private final ReturnRequestRepository returnRequestRepository;
    private final AdminNotificationRepository adminNotificationRepository;
    private final AppearanceSettingsRepository appearanceSettingsRepository;
    private final PasswordEncoder passwordEncoder;

    public void seed() {
        Category coussins = category(
                "Coussins de Salon",
                "/coussins-de-salon",
                "Lin lavé, bouclette et velours. Formes carrées et galettes d'assise.",
                IMG_COUSSIN_1, 1, true);
        Category miroirs = category(
                "Miroirs Organiques",
                "/miroirs-organiques",
                "Silhouettes ondulées, arches biseautées et cadres en laiton brossé.",
                IMG_MIROIR_1, 2, true);

        List<Product> products = seedProducts(coussins, miroirs);
        seedCollections(products, coussins, miroirs);
        seedBanners();
        seedHomeContent(products);
        seedAppearance();
        seedCoupons();
        seedDiscounts(products, coussins);
        List<User> clients = seedClients();
        List<Order> orders = seedOrders(clients, products);
        seedReviews(orders);
        seedReturns(orders);
        seedNotifications(orders);
        log.info("Seed démo terminé — catalogue, accueil, clients, commandes, avis, promos.");
    }

    private List<Product> seedProducts(Category coussins, Category miroirs) {
        if (productRepository.count() > 0) {
            log.info("Produits déjà présents, skip création produits.");
            return productRepository.findAllByOrderByCreatedAtDesc();
        }
        List<Product> products = new ArrayList<>();
        products.add(coussin(coussins, "Coussin Lin Cuit Terra", "coussin-lin-cuit-terra", "CUI-TERRA-45",
                "Lin lavé français, teinte terracotta. Garnissage plume et fibre.",
                89, 42, 28, true, false, false, IMG_COUSSIN_1, "#9E4228,#E8D6C9"));
        products.add(coussin(coussins, "Coussin Bouclé Écru", "coussin-boucle-ecru", "BOU-ECRU-45",
                "Bouclette texturée écru, passepoil délicat, confort d'atelier.",
                75, 36, 40, false, true, false, IMG_COUSSIN_2, "#E8D6C9,#DCC0B9"));
        products.add(coussin(coussins, "Coussin Velours Brique", "coussin-velours-brique", "VEL-BRIQ-50",
                "Velours côtelé brique, envers lin, volume généreux.",
                95, 48, 18, false, false, false, IMG_COUSSIN_3, "#7C321C,#9E4228"));
        products.add(coussin(coussins, "Coussin Côtelé Sable", "coussin-cotele-sable", "COT-SABL-45",
                "Coton côtelé sable, finition main, idéal canapé ou banquette.",
                69, 32, 35, false, false, false, IMG_COUSSIN_4, "#C4A484,#F1DFD9"));
        products.add(miroir(miroirs, "Miroir Arche Solis", "miroir-arche-solis", "MIR-SOLIS",
                "Arche en laiton brossé, verre biseauté, pièce d'exception.",
                320, 180, 8, false, false, true, IMG_MIROIR_1));
        products.add(miroir(miroirs, "Miroir Ondulé Laiton", "miroir-ondule-laiton", "MIR-ONDUL",
                "Silhouette organique, cadre laiton, reflet doux.",
                280, 155, 10, true, false, false, IMG_MIROIR_2));
        products.add(miroir(miroirs, "Miroir Organique Alba", "miroir-organique-alba", "MIR-ALBA",
                "Forme fluide, verre clair, accroche murale invisible.",
                245, 130, 12, false, false, false, IMG_MIROIR_3));
        products.add(miroir(miroirs, "Miroir Biseauté Provence", "miroir-biseaute-provence", "MIR-PROV",
                "Grand format biseauté, cadre bronze, lumière du sud.",
                360, 210, 6, false, true, false, IMG_MIROIR_4));
        productRepository.saveAll(products);
        log.info("{} produits catalogue créés.", products.size());
        return products;
    }

    private void seedCollections(List<Product> products, Category coussins, Category miroirs) {
        if (collectionRepository.count() > 0) {
            log.info("Collections déjà présentes, skip seed.");
            return;
        }
        Collection automne = collectionRepository.save(Collection.builder()
                .nom("Édition Automne-Hiver")
                .slug("edition-automne-hiver")
                .description("La sélection chaude de la saison : lin cuit, bouclé et velours brique.")
                .imageUrl(IMG_COUSSIN_1)
                .bannerUrl(IMG_HERO)
                .type("manuel")
                .tags("automne,lin,velours")
                .statut("active")
                .featured(true)
                .priorite(2)
                .visHomepage(true)
                .visMenu(true)
                .visMobile(true)
                .homepagePosition("principale")
                .menuFeatured(true)
                .menuParentCategory(coussins.getNom())
                .linkedCategories(coussins.getNom())
                .metaTitle("Édition Automne-Hiver")
                .build());
        Collection lumiere = collectionRepository.save(Collection.builder()
                .nom("Laiton & Lumière")
                .slug("laiton-et-lumiere")
                .description("Miroirs organiques et arches biseautées pour capter la lumière du salon.")
                .imageUrl(IMG_MIROIR_1)
                .bannerUrl(IMG_MIROIR_2)
                .type("manuel")
                .tags("miroir,laiton")
                .statut("active")
                .featured(true)
                .priorite(1)
                .visHomepage(true)
                .visMenu(true)
                .visMobile(true)
                .homepagePosition("secondaire-haut")
                .menuFeatured(true)
                .menuParentCategory(miroirs.getNom())
                .linkedCategories(miroirs.getNom())
                .metaTitle("Laiton & Lumière")
                .build());
        for (Product p : products) {
            boolean isCoussin = p.getCategory() != null && p.getCategory().getId().equals(coussins.getId());
            p.setCollections(isCoussin ? automne.getNom() : lumiere.getNom());
        }
        productRepository.saveAll(products);
        log.info("2 collections créées: {} et {}.", automne.getNom(), lumiere.getNom());
    }

    private void seedBanners() {
        if (bannerRepository.count() > 0) {
            log.info("Bannières déjà présentes, skip seed.");
            return;
        }
        bannerRepository.save(Banner.builder()
                .titre("L'Art du Reflet & la Douceur de la Matière")
                .sousTitre("Collections exclusives de miroirs aux courbes organiques et coussins en lin lavé, conçus pour sublimer vos intérieurs.")
                .imageUrl(IMG_HERO)
                .ctaTexte("Découvrir la collection")
                .ctaLien("/produits")
                .position(BannerPosition.HOMEPAGE_HERO)
                .audience(BannerAudience.ALL)
                .statut(BannerStatut.ACTIF)
                .actif(true)
                .priorite(1)
                .ordre(1)
                .dureeSecondes(6)
                .animation("fade")
                .build());
        bannerRepository.save(Banner.builder()
                .titre("Pièces façonnées à la main en atelier")
                .sousTitre("Lin écologique, laiton brossé, séries limitées — livrées partout en Tunisie.")
                .imageUrl(IMG_LOOK)
                .ctaTexte("Voir les nouveautés")
                .ctaLien("/produits")
                .position(BannerPosition.HOMEPAGE_HERO)
                .audience(BannerAudience.ALL)
                .statut(BannerStatut.ACTIF)
                .actif(true)
                .priorite(2)
                .ordre(2)
                .dureeSecondes(6)
                .animation("fade")
                .build());
        log.info("2 bannières hero créées.");
    }

    private void seedHomeContent(List<Product> products) {
        HomeContent home = homeContentRepository.findAll().stream().findFirst()
                .orElseGet(() -> homeContentRepository.save(HomeContent.builder()
                        .benefits(new ArrayList<>())
                        .reassurance(new ArrayList<>())
                        .featuredProducts(new ArrayList<>())
                        .lookHotspots(new ArrayList<>())
                        .build()));
        if (home.getBenefits() == null) home.setBenefits(new ArrayList<>());
        if (home.getReassurance() == null) home.setReassurance(new ArrayList<>());
        if (home.getFeaturedProducts() == null) home.setFeaturedProducts(new ArrayList<>());
        if (home.getLookHotspots() == null) home.setLookHotspots(new ArrayList<>());

        setIfBlank(home::getPromoBarText, home::setPromoBarText,
                "Livraison offerte dès 120 DT d'achats — Pièces façonnées à la main en atelier");
        setIfBlank(home::getHeroEyebrow, home::setHeroEyebrow,
                "Nouvelle Édition Automne-Hiver • Fabriqué artisanalement");
        setIfBlank(home::getHeroSecondaryCtaText, home::setHeroSecondaryCtaText, "Explorer les miroirs");
        setIfBlank(home::getHeroSecondaryCtaLink, home::setHeroSecondaryCtaLink, "#univers-phares");
        setIfBlank(home::getHeroNoteTitle, home::setHeroNoteTitle, "100% Atelier");
        setIfBlank(home::getHeroNoteSubtitle, home::setHeroNoteSubtitle, "Tunis & Cap Bon");
        setIfBlank(home::getHeroBadgeTitle, home::setHeroBadgeTitle, "Matière Brute & Reflet");
        setIfBlank(home::getHeroBadgeSubtitle, home::setHeroBadgeSubtitle, "Arche Solis & Lin Cuit");
        setIfBlank(home::getHeroPillTitle, home::setHeroPillTitle, "Finition");
        setIfBlank(home::getHeroPillText, home::setHeroPillText, "Laiton brossé main & lin écologique");
        setIfBlank(home::getUniversesEyebrow, home::setUniversesEyebrow, "Harmonies Complémentaires");
        setIfBlank(home::getUniversesTitle, home::setUniversesTitle, "Les Deux Univers de l'Atelier");
        setIfBlank(home::getUniversesIntro, home::setUniversesIntro,
                "Chaque pièce dialogue avec l'espace. Du tissu feutré capturant la chaleur au verre biseauté qui diffuse la lumière.");
        setIfBlank(home::getProductsEyebrow, home::setProductsEyebrow, "Sélection Emblématique");
        setIfBlank(home::getProductsTitle, home::setProductsTitle, "Les Pièces Maîtresses de la Saison");
        setIfBlank(home::getLookEyebrow, home::setLookEyebrow, "Composer l'espace");
        setIfBlank(home::getLookTitle, home::setLookTitle, "Shop the Look");
        setIfBlank(home::getLookImageUrl, home::setLookImageUrl, IMG_LOOK);
        setIfBlank(home::getManifestoCaptionTitle, home::setManifestoCaptionTitle, "Savoir-faire");
        setIfBlank(home::getManifestoTitle, home::setManifestoTitle, "L'atelier, la matière, le temps");
        setIfBlank(home::getManifestoBody, home::setManifestoBody,
                "Chaque coussin et chaque miroir passe par la main : coupe, couture, brossage du laiton. Rien n'est accéléré.");
        setIfBlank(home::getNewsletterTitle, home::setNewsletterTitle, "L'édition de l'atelier");
        setIfBlank(home::getNewsletterSubtitle, home::setNewsletterSubtitle,
                "Nouveautés, pièces limitées et conseils matière — un courrier sobre, quelques fois par saison.");
        setIfBlank(home::getNewsletterPlaceholder, home::setNewsletterPlaceholder, "Votre adresse email…");
        setIfBlank(home::getNewsletterButtonText, home::setNewsletterButtonText, "S'inscrire");

        if (home.getFeaturedProducts().isEmpty()) {
            int i = 0;
            for (Product product : products) {
                if (i >= 8) break;
                home.getFeaturedProducts().add(HomeFeaturedProduct.builder()
                        .productId(product.getId()).displayOrder(i).homeContent(home).build());
                i++;
            }
        }
        if (home.getBenefits().isEmpty()) {
            home.getBenefits().add(benefit(home, "handshake", "Fait main", "Couture et assemblage en petit atelier.", "Pièce unique", 0));
            home.getBenefits().add(benefit(home, "eco", "Matières nobles", "Lin lavé, velours et laiton brossé.", "Traçabilité", 1));
            home.getBenefits().add(benefit(home, "schedule", "Séries courtes", "Éditions limitées, pas de surproduction.", "Stock réel", 2));
        }
        if (home.getReassurance().isEmpty()) {
            home.getReassurance().add(reassurance(home, "local_shipping", "Livraison soignée", "Partout en Tunisie, 1 à 5 jours.", 0));
            home.getReassurance().add(reassurance(home, "cached", "Retours 14 jours", "Pièce intacte, remboursement simple.", 1));
            home.getReassurance().add(reassurance(home, "verified", "Atelier certifié", "Finitions contrôlées une à une.", 2));
            home.getReassurance().add(reassurance(home, "payments", "Paiement flexible", "Carte ou espèces à la livraison.", 3));
        }
        if (home.getLookHotspots().isEmpty() && products.size() >= 2) {
            home.getLookHotspots().add(hotspot(home, products.get(0).getId(), 32, 58, 0));
            home.getLookHotspots().add(hotspot(home, products.get(Math.min(4, products.size() - 1)).getId(), 68, 36, 1));
        }
        homeContentRepository.save(home);
        log.info("Contenu accueil (promo, hero, look, réassurance, newsletter) initialisé.");
    }

    private void seedAppearance() {
        AppearanceSettings fo = appearanceSettingsRepository.findByScope("frontoffice")
                .orElseGet(() -> appearanceSettingsRepository.save(AppearanceSettings.builder()
                        .scope("frontoffice")
                        .primaryColor("#5E1C08")
                        .secondaryColor("#9E4228")
                        .buttonColor("#7C321C")
                        .buttonHoverColor("#5E1C08")
                        .buttonTextColor("#FFFFFF")
                        .badgeColor("#9E4228")
                        .fontPrimary("EB Garamond")
                        .fontSecondary("Manrope")
                        .fontButton("Manrope")
                        .fontBadge("Manrope")
                        .borderRadius(4)
                        .animations(true)
                        .showIcons(true)
                        .showLogo(true)
                        .logoScale(100)
                        .logoAlign("left")
                        .build()));
        if (isBlank(fo.getBrandName())) fo.setBrandName("Maison Terra");
        if (isBlank(fo.getSlogan())) fo.setSlogan("Pièces façonnées à la main en atelier");
        if (isBlank(fo.getPhone())) fo.setPhone("+216 71 000 000");
        if (isBlank(fo.getEmail())) fo.setEmail("hello@maisonterra.tn");
        if (isBlank(fo.getDomain())) fo.setDomain("localhost:3001");
        if (isBlank(fo.getInstagram())) fo.setInstagram("https://instagram.com/maisonterra");
        if (isBlank(fo.getFacebook())) fo.setFacebook("https://facebook.com/maisonterra");
        appearanceSettingsRepository.save(fo);
        log.info("Identité frontoffice (marque, contact) initialisée.");
    }

    private void seedCoupons() {
        if (couponRepository.count() > 0) {
            log.info("Coupons déjà présents, skip seed.");
            return;
        }
        LocalDate today = LocalDate.now();
        couponRepository.save(Coupon.builder()
                .code("ATELIER10")
                .type("pourcentage")
                .valeur(10)
                .montantMin(100)
                .dateDebut(today.minusDays(1))
                .dateFin(today.plusMonths(6))
                .statut("actif")
                .limiteGlobale(200)
                .limiteClient(1)
                .build());
        couponRepository.save(Coupon.builder()
                .code("BIENVENUE")
                .type("fixe")
                .valeur(20)
                .montantMin(80)
                .dateDebut(today.minusDays(1))
                .dateFin(today.plusMonths(12))
                .statut("actif")
                .limiteGlobale(0)
                .limiteClient(1)
                .segment("NOUVEAU")
                .auto(true)
                .autoTrigger("first_order")
                .build());
        couponRepository.save(Coupon.builder()
                .code("LIVRAISON")
                .type("livraison")
                .valeur(0)
                .montantMin(120)
                .dateDebut(today.minusDays(1))
                .dateFin(today.plusMonths(3))
                .statut("actif")
                .limiteClient(0)
                .build());
        log.info("3 coupons créés: ATELIER10, BIENVENUE, LIVRAISON.");
    }

    private void seedDiscounts(List<Product> products, Category coussins) {
        if (discountRepository.count() > 0 || products.isEmpty()) {
            return;
        }
        Product target = products.stream()
                .filter(p -> "coussin-velours-brique".equals(p.getSlug()))
                .findFirst()
                .orElse(products.get(0));
        LocalDate today = LocalDate.now();
        discountRepository.save(Discount.builder()
                .nom("Velours −15%")
                .type("pourcentage")
                .valeur(15)
                .productId(target.getId())
                .productName(target.getNom())
                .category(coussins)
                .prixOriginal(target.getSalePrice())
                .prixFinal(Math.round(target.getSalePrice() * 0.85 * 100.0) / 100.0)
                .statut("actif")
                .dateDebut(today.minusDays(1))
                .dateFin(today.plusMonths(1))
                .build());
        target.setPromoActive(true);
        target.setPromoPrice(Math.round(target.getSalePrice() * 0.85 * 100.0) / 100.0);
        target.setPromoStart(today.minusDays(1));
        target.setPromoEnd(today.plusMonths(1));
        target.setBadgePromo(true);
        productRepository.save(target);
        log.info("1 remise produit créée sur {}.", target.getNom());
    }

    private List<User> seedClients() {
        Role clientRole = roleRepository.findByName("CLIENT")
                .orElseThrow(() -> new RuntimeException("Rôle CLIENT introuvable"));
        Segment nouveau = segmentRepository.findByName("NOUVEAU").orElseThrow();
        Segment fidele = segmentRepository.findByName("FIDELE").orElseThrow();
        Segment vip = segmentRepository.findByName("VIP").orElseThrow();
        String hash = passwordEncoder.encode(DEMO_CLIENT_PASSWORD);

        List<User> clients = new ArrayList<>();
        clients.add(client("Amira", "Ben Ali", "amira.benali@example.com", "+216 20 111 111",
                nouveau, clientRole, hash, Gender.FEMME, "15 rue de Marseille", "Tunis", "1000"));
        clients.add(client("Karim", "Trabelsi", "karim.trabelsi@example.com", "+216 22 222 222",
                fidele, clientRole, hash, Gender.HOMME, "8 avenue Habib Bourguiba", "La Marsa", "2078"));
        clients.add(client("Leila", "Mansour", "leila.mansour@example.com", "+216 23 333 333",
                vip, clientRole, hash, Gender.FEMME, "22 rue de la Liberté", "Sidi Bou Said", "2026"));
        log.info("Comptes clients démo (mdp {}): amira / karim / leila @example.com", DEMO_CLIENT_PASSWORD);
        return clients;
    }

    private User client(String first, String last, String email, String phone, Segment segment,
                        Role role, String hash, Gender gender, String address, String city, String postal) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> userRepository.save(User.builder()
                .firstName(first)
                .lastName(last)
                .email(email)
                .password(hash)
                .phone(phone)
                .gender(gender)
                .address(address)
                .city(city)
                .postalCode(postal)
                .gouvernorat("Tunis")
                .country("Tunisie")
                .status(AccountStatus.ACTIVE)
                .segment(segment)
                .role(role)
                .build()));
    }

    private List<Order> seedOrders(List<User> clients, List<Product> products) {
        if (orderRepository.count() > 0 || clients.size() < 3 || products.size() < 4) {
            if (orderRepository.count() > 0) log.info("Commandes déjà présentes, skip seed.");
            return orderRepository.findAllByOrderByCreatedAtDesc();
        }
        Product p0 = products.get(0);
        Product p1 = products.get(1);
        Product p4 = products.get(Math.min(4, products.size() - 1));
        Product p2 = products.get(2);

        List<Order> orders = new ArrayList<>();
        orders.add(order("CMD-SEED-001", clients.get(0), OrderStatus.EN_ATTENTE, PaymentMethod.ESPECES_LIVRAISON,
                null, 0, List.of(line(p0, 1), line(p1, 2))));
        orders.add(order("CMD-SEED-002", clients.get(1), OrderStatus.CONFIRMEE, PaymentMethod.CARTE,
                "ATELIER10", 16.4, List.of(line(p2, 1))));
        orders.add(order("CMD-SEED-003", clients.get(2), OrderStatus.LIVREE, PaymentMethod.CARTE,
                null, 0, List.of(line(p4, 1), line(p0, 1))));
        orders.add(order("CMD-SEED-004", clients.get(1), OrderStatus.EXPEDIEE, PaymentMethod.ESPECES_LIVRAISON,
                "LIVRAISON", 7, List.of(line(p1, 1))));
        orders.add(order("CMD-SEED-005", clients.get(0), OrderStatus.ANNULEE, PaymentMethod.CARTE,
                null, 0, List.of(line(p2, 1))));
        log.info("{} commandes démo créées (attente, confirmée, livrée, expédiée, annulée).", orders.size());
        return orders;
    }

    private Order order(String reference, User user, OrderStatus status, PaymentMethod payment,
                        String coupon, double couponDiscount, List<OrderItem> lines) {
        double subtotal = lines.stream().mapToDouble(OrderItem::getLineTotal).sum();
        double tvaRate = 19;
        double tva = Math.round(subtotal * tvaRate) / 100.0;
        double shipping = "LIVRAISON".equals(coupon) ? 0 : 7;
        double total = Math.round((subtotal + tva + shipping - couponDiscount) * 100.0) / 100.0;
        Order o = Order.builder()
                .reference(reference)
                .email(user.getEmail())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .phone(user.getPhone())
                .address(user.getAddress())
                .city(user.getCity())
                .postalCode(user.getPostalCode())
                .gouvernorat(user.getGouvernorat())
                .shippingZoneName("Grand Tunis")
                .shippingCost(shipping)
                .subtotal(subtotal)
                .tvaRate(tvaRate)
                .tvaAmount(tva)
                .total(total)
                .couponCode(coupon)
                .couponDiscount(couponDiscount)
                .paymentMethod(payment)
                .status(status)
                .user(user)
                .items(new ArrayList<>())
                .build();
        for (OrderItem item : lines) {
            item.setOrder(o);
            o.getItems().add(item);
        }
        return orderRepository.save(o);
    }

    private OrderItem line(Product p, int qty) {
        double price = p.getSalePrice();
        return OrderItem.builder()
                .productId(p.getId())
                .productName(p.getNom())
                .productSlug(p.getSlug())
                .image(p.getImageUrl())
                .unitPrice(price)
                .quantity(qty)
                .lineTotal(price * qty)
                .size(p.getSizes() != null && p.getSizes().contains("45") ? "45 × 45" : null)
                .build();
    }

    private void seedReviews(List<Order> orders) {
        if (reviewRepository.count() > 0) return;
        Order delivered = orders.stream()
                .filter(o -> o.getStatus() == OrderStatus.LIVREE && !o.getItems().isEmpty())
                .findFirst()
                .orElse(null);
        if (delivered == null || delivered.getUser() == null) return;
        OrderItem item = delivered.getItems().get(0);
        reviewRepository.save(Review.builder()
                .user(delivered.getUser())
                .order(delivered)
                .productId(item.getProductId())
                .productName(item.getProductName())
                .note(5)
                .commentaire("Pièce magnifique, le lin est exactement comme sur les photos. Livraison soignée.")
                .statut("Approuvé")
                .reponse("Merci Leila, ravie que l'Arche Solis ait trouvé sa place.")
                .build());
        log.info("1 avis client approuvé créé.");
    }

    private void seedReturns(List<Order> orders) {
        if (returnRequestRepository.count() > 0) return;
        Order delivered = orders.stream()
                .filter(o -> o.getStatus() == OrderStatus.LIVREE && o.getItems().size() > 1)
                .findFirst()
                .orElse(null);
        if (delivered == null) return;
        OrderItem item = delivered.getItems().get(1);
        returnRequestRepository.save(ReturnRequest.builder()
                .reference("RET-SEED-001")
                .order(delivered)
                .orderItemId(item.getId())
                .productId(item.getProductId())
                .productName(item.getProductName())
                .productImage(item.getImage())
                .amount(item.getLineTotal())
                .customerName(delivered.getFirstName() + " " + delivered.getLastName())
                .customerEmail(delivered.getEmail())
                .raison("Taille / format")
                .commentaire("Le coussin est un peu plus petit que prévu pour le canapé.")
                .status(ReturnStatus.EN_ATTENTE)
                .build());
        log.info("1 demande de retour créée.");
    }

    private void seedNotifications(List<Order> orders) {
        if (adminNotificationRepository.count() > 0 || orders.isEmpty()) return;
        Order first = orders.get(0);
        adminNotificationRepository.save(AdminNotification.builder()
                .type("ORDER")
                .title("Nouvelle commande " + first.getReference())
                .message(first.getFirstName() + " " + first.getLastName() + " — " + first.getTotal() + " DT")
                .link("/commandes")
                .orderId(first.getId())
                .read(false)
                .build());
        adminNotificationRepository.save(AdminNotification.builder()
                .type("RETURN")
                .title("Retour RET-SEED-001")
                .message("Une demande de retour est en attente d'inspection.")
                .link("/retours")
                .read(false)
                .build());
        log.info("2 notifications admin créées.");
    }

    private Category category(String nom, String slug, String description, String image,
                              int position, boolean homepage) {
        return categoryRepository.findBySlug(slug).orElseGet(() -> categoryRepository.save(
                Category.builder()
                        .nom(nom)
                        .slug(slug)
                        .description(description)
                        .imageUrl(image)
                        .type("Principale")
                        .visMenu(true)
                        .visHomepage(homepage)
                        .visMobile(true)
                        .visFooter(true)
                        .menuPosition(position)
                        .displayOrder(position)
                        .statut("actif")
                        .vedette(homepage)
                        .build()));
    }

    private Product coussin(Category category, String nom, String slug, String sku,
                            String description, double price, double cost, int stock,
                            boolean nouveau, boolean bestSeller, boolean exclusif,
                            String image, String colors) {
        Product product = base(category, nom, slug, sku, description, price, cost, stock,
                nouveau, bestSeller, exclusif, image);
        product.setColors(colors);
        product.setSizes("45x45,50x50");
        product.setWeight(0.8);
        product.setDimensionLength(45);
        product.setDimensionWidth(45);
        product.setDimensionHeight(12);
        product.getVariants().add(variant(product, "45 × 45", sku + "-45", price, stock / 2,
                colors.split(",")[0].trim()));
        product.getVariants().add(variant(product, "50 × 50", sku + "-50", price + 10, stock - stock / 2,
                colors.split(",")[0].trim()));
        return product;
    }

    private Product miroir(Category category, String nom, String slug, String sku,
                           String description, double price, double cost, int stock,
                           boolean nouveau, boolean bestSeller, boolean exclusif,
                           String image) {
        Product product = base(category, nom, slug, sku, description, price, cost, stock,
                nouveau, bestSeller, exclusif, image);
        product.setColors("#C9A227");
        product.setWeight(6.5);
        product.setDimensionLength(80);
        product.setDimensionWidth(4);
        product.setDimensionHeight(110);
        product.getVariants().add(variant(product, "Laiton brossé", sku + "-LAI", price, stock, "#C9A227"));
        return product;
    }

    private Product base(Category category, String nom, String slug, String sku,
                         String description, double price, double cost, int stock,
                         boolean nouveau, boolean bestSeller, boolean exclusif,
                         String image) {
        return Product.builder()
                .nom(nom)
                .slug(slug)
                .sku(sku)
                .description(description)
                .category(category)
                .salePrice(price)
                .costPrice(cost)
                .stock(stock)
                .statut("actif")
                .badgeNouveau(nouveau)
                .nouveauteSince(nouveau ? LocalDateTime.now() : null)
                .nouveauteDureeJours(nouveau ? 14 : null)
                .badgeBestSeller(bestSeller)
                .badgeExclusif(exclusif)
                .visibleSite(true)
                .visibleCategory(true)
                .metaTitle(nom)
                .performance("standard")
                .imageUrl(image)
                .mixMatchEnabled(false)
                .variants(new ArrayList<>())
                .build();
    }

    private ProductVariant variant(Product product, String label, String sku,
                                   double price, int stock, String swatch) {
        return ProductVariant.builder()
                .product(product)
                .label(label)
                .sku(sku)
                .price(price)
                .stock(Math.max(stock, 1))
                .colorSwatch(swatch)
                .build();
    }

    private HomeBenefit benefit(HomeContent home, String icon, String title, String text, String caption, int order) {
        return HomeBenefit.builder()
                .homeContent(home).icon(icon).title(title).text(text).caption(caption).displayOrder(order)
                .build();
    }

    private HomeReassurance reassurance(HomeContent home, String icon, String title, String text, int order) {
        return HomeReassurance.builder()
                .homeContent(home).icon(icon).title(title).text(text).displayOrder(order)
                .build();
    }

    private HomeLookHotspot hotspot(HomeContent home, Long productId, double x, double y, int order) {
        return HomeLookHotspot.builder()
                .homeContent(home).productId(productId).xPercent(x).yPercent(y).displayOrder(order)
                .build();
    }

    private static void setIfBlank(java.util.function.Supplier<String> getter,
                                   java.util.function.Consumer<String> setter, String value) {
        if (isBlank(getter.get())) setter.accept(value);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
