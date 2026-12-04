package com.ecommerce.service;

import com.ecommerce.dto.request.CouponRequest;
import com.ecommerce.dto.response.CouponResponse;
import com.ecommerce.dto.response.PromotionStatsResponse;
import com.ecommerce.entity.Coupon;
import com.ecommerce.entity.CouponUsage;
import com.ecommerce.entity.User;
import com.ecommerce.repository.CouponRepository;
import com.ecommerce.repository.CouponUsageRepository;
import com.ecommerce.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CouponService {

    private final CouponRepository couponRepository;
    private final CouponUsageRepository couponUsageRepository;
    private final UserRepository userRepository;
    private final com.ecommerce.repository.OrderRepository orderRepository;

    // ── Get all coupons ────────────────────────────────────────────
    @Transactional(readOnly = true)
    public List<CouponResponse> getAllCoupons() {
        return couponRepository.findAllOrderByCreatedAtDesc().stream()
                .map(this::mapToResponse)
                .toList();
    }

    // ── Get coupon by ID ───────────────────────────────────────────
    @Transactional(readOnly = true)
    public CouponResponse getCouponById(Long id) {
        return mapToResponse(findOrThrow(id));
    }

    // ── Create coupon ──────────────────────────────────────────────
    @Transactional
    public CouponResponse createCoupon(CouponRequest request) {
        String code = request.getCode().trim().toUpperCase();

        if (couponRepository.existsByCode(code)) {
            throw new IllegalArgumentException("Un coupon avec ce code existe déjà: " + code);
        }

        // Auto-compute statut based on dates
        String statut = computeStatut(request.getStatut(), request.getDateDebut(), request.getDateFin());

        Coupon coupon = Coupon.builder()
                .code(code)
                .type(request.getType())
                .valeur(request.getValeur())
                .montantMin(request.getMontantMin())
                .dateDebut(request.getDateDebut())
                .dateFin(request.getDateFin())
                .heureDebut(request.getHeureDebut())
                .heureFin(request.getHeureFin())
                .statut(statut)
                .limiteGlobale(request.getLimiteGlobale())
                .limiteClient(request.getLimiteClient())
                .segment(request.getSegment())
                .categories(joinList(request.getCategories()))
                .produits(joinList(request.getProduits()))
                .auto(request.isAuto())
                .autoTrigger(request.getAutoTrigger())
                .build();

        coupon = couponRepository.save(coupon);
        return mapToResponse(coupon);
    }

    // ── Update coupon ──────────────────────────────────────────────
    @Transactional
    public CouponResponse updateCoupon(Long id, CouponRequest request) {
        Coupon coupon = findOrThrow(id);

        String newCode = request.getCode().trim().toUpperCase();
        if (!coupon.getCode().equals(newCode) && couponRepository.existsByCode(newCode)) {
            throw new IllegalArgumentException("Un coupon avec ce code existe déjà: " + newCode);
        }

        String statut = computeStatut(request.getStatut(), request.getDateDebut(), request.getDateFin());

        coupon.setCode(newCode);
        coupon.setType(request.getType());
        coupon.setValeur(request.getValeur());
        coupon.setMontantMin(request.getMontantMin());
        coupon.setDateDebut(request.getDateDebut());
        coupon.setDateFin(request.getDateFin());
        coupon.setHeureDebut(request.getHeureDebut());
        coupon.setHeureFin(request.getHeureFin());
        coupon.setStatut(statut);
        coupon.setLimiteGlobale(request.getLimiteGlobale());
        coupon.setLimiteClient(request.getLimiteClient());
        coupon.setSegment(request.getSegment());
        coupon.setCategories(joinList(request.getCategories()));
        coupon.setProduits(joinList(request.getProduits()));
        coupon.setAuto(request.isAuto());
        coupon.setAutoTrigger(request.getAutoTrigger());

        coupon = couponRepository.save(coupon);
        return mapToResponse(coupon);
    }

    // ── Delete coupon ──────────────────────────────────────────────
    @Transactional
    public void deleteCoupon(Long id) {
        Coupon coupon = findOrThrow(id);
        couponUsageRepository.deleteByCouponId(id);
        couponRepository.delete(coupon);
    }

    // ── Toggle statut ──────────────────────────────────────────────
    @Transactional
    public CouponResponse toggleStatut(Long id) {
        Coupon coupon = findOrThrow(id);
        switch (coupon.getStatut()) {
            case "actif" -> coupon.setStatut("brouillon");
            case "brouillon", "planifie" -> coupon.setStatut("actif");
            default -> throw new IllegalArgumentException("Impossible de changer le statut d'un coupon expiré");
        }
        coupon = couponRepository.save(coupon);
        return mapToResponse(coupon);
    }

    // ── Get active auto-trigger coupon by trigger name ────────────
    @Transactional(readOnly = true)
    public Optional<CouponResponse> getActiveAutoTriggerCoupon(String trigger) {
        return couponRepository.findFirstByAutoTrueAndAutoTriggerAndStatut(trigger, "actif")
                .map(this::mapToResponse);
    }

    // ── Validate coupon for a user ─────────────────────────────────

    /** Coupon appliqué à une commande : code et remise calculée côté serveur. */
    public record AppliedCoupon(String code, double discount, boolean freeShipping) {}

    /**
     * Vérification avant paiement (panier). L'utilisateur vient du jeton, jamais d'un paramètre.
     * {@code subtotal} (facultatif) permet d'annoncer tout de suite un minimum d'achat non atteint.
     */
    @Transactional(readOnly = true)
    public CouponResponse validateCoupon(String code, User user, Double subtotal) {
        Coupon coupon = couponRepository.findByCode(normalize(code))
                .orElseThrow(() -> new IllegalArgumentException("Code coupon introuvable"));
        assertUsable(coupon, user);
        if (subtotal != null && coupon.getMontantMin() > 0 && subtotal < coupon.getMontantMin()) {
            throw new IllegalArgumentException(String.format(Locale.FRANCE,
                    "Ce coupon s'applique dès %.2f DT d'achat.", coupon.getMontantMin()));
        }
        return mapToResponse(coupon);
    }

    /**
     * Applique un coupon à une commande en cours : mêmes règles que {@link #validateCoupon},
     * plus le minimum d'achat et le périmètre (catégories / produits), sur les montants du serveur.
     */
    @Transactional
    public AppliedCoupon applyToOrder(String code, User user, List<com.ecommerce.entity.OrderItem> items,
                                      Map<Long, com.ecommerce.entity.Product> products) {
        Coupon coupon = couponRepository.findByCodeForUpdate(normalize(code))
                .orElseThrow(() -> new IllegalArgumentException("Code coupon introuvable"));
        assertUsable(coupon, user);

        Set<String> cats = new HashSet<>(lower(splitList(coupon.getCategories())));
        Set<String> prods = new HashSet<>(lower(splitList(coupon.getProduits())));
        double eligible = 0.0;
        double subtotal = 0.0;
        for (com.ecommerce.entity.OrderItem item : items) {
            subtotal += item.getLineTotal();
            if (inScope(products.get(item.getProductId()), cats, prods)) eligible += item.getLineTotal();
        }
        if (coupon.getMontantMin() > 0 && subtotal < coupon.getMontantMin()) {
            throw new IllegalArgumentException(String.format(Locale.FRANCE,
                    "Le coupon %s s'applique dès %.2f DT d'achat.", coupon.getCode(), coupon.getMontantMin()));
        }
        if (eligible <= 0) {
            throw new IllegalArgumentException("Le coupon " + coupon.getCode() + " ne s'applique à aucun article de votre panier.");
        }

        double discount = 0.0;
        if ("pourcentage".equals(coupon.getType())) {
            double pct = Math.max(0, Math.min(100, coupon.getValeur()));
            discount = Math.round(eligible * pct) / 100.0;
        } else if ("fixe".equals(coupon.getType())) {
            discount = Math.max(0, Math.min(coupon.getValeur(), eligible));
        }
        // « livraison » : frais de port offerts, aucune remise sur les articles
        boolean freeShipping = "livraison".equals(coupon.getType());
        return new AppliedCoupon(coupon.getCode(), WalletService.money(discount), freeShipping);
    }

    /** Toutes les règles d'éligibilité d'un coupon pour ce client, maintenant. */
    private void assertUsable(Coupon coupon, User user) {
        if (!"actif".equals(coupon.getStatut())) {
            throw new IllegalArgumentException("Ce coupon n'est pas actif");
        }
        LocalDate today = LocalDate.now();
        if (coupon.getDateDebut() != null && today.isBefore(coupon.getDateDebut())) {
            throw new IllegalArgumentException("Ce coupon n'est pas encore valide");
        }
        if (coupon.getDateFin() != null && today.isAfter(coupon.getDateFin())) {
            throw new IllegalArgumentException("Ce coupon a expiré");
        }
        if (coupon.getHeureDebut() != null && coupon.getHeureFin() != null) {
            java.time.LocalTime now = java.time.LocalTime.now();
            boolean inWindow = coupon.getHeureDebut().isBefore(coupon.getHeureFin())
                    ? !now.isBefore(coupon.getHeureDebut()) && !now.isAfter(coupon.getHeureFin())
                    : !now.isBefore(coupon.getHeureDebut()) || !now.isAfter(coupon.getHeureFin()); // plage de nuit
            if (!inWindow) throw new IllegalArgumentException("Ce coupon n'est pas valable à cette heure-ci");
        }
        if (coupon.getLimiteGlobale() > 0 && coupon.getUtilisations() >= coupon.getLimiteGlobale()) {
            throw new IllegalArgumentException("Ce coupon a atteint sa limite d'utilisation");
        }

        boolean needsAccount = coupon.getLimiteClient() > 0
                || (coupon.getSegment() != null && !coupon.getSegment().isBlank() && !"tous".equalsIgnoreCase(coupon.getSegment()))
                || "premiere_commande".equals(coupon.getAutoTrigger());
        if (user == null) {
            if (needsAccount) throw new IllegalArgumentException("Connectez-vous pour utiliser ce coupon");
            return;
        }
        if (coupon.getLimiteClient() > 0) {
            int userUsages = couponUsageRepository.countUsageByUserAndCoupon(coupon.getId(), user.getId());
            if (userUsages >= coupon.getLimiteClient()) {
                throw new IllegalArgumentException("Vous avez déjà utilisé ce coupon le nombre maximum de fois");
            }
        }
        if (coupon.getSegment() != null && !coupon.getSegment().isBlank() && !"tous".equalsIgnoreCase(coupon.getSegment())) {
            if (user.getSegment() == null || !user.getSegment().getName().equalsIgnoreCase(coupon.getSegment())) {
                throw new IllegalArgumentException("Ce coupon n'est pas disponible pour votre segment");
            }
        }
        if ("premiere_commande".equals(coupon.getAutoTrigger())
                && orderRepository.countByUserIdAndStatusNot(user.getId(), com.ecommerce.enums.OrderStatus.ANNULEE) > 0) {
            throw new IllegalArgumentException("Ce coupon est réservé à la première commande");
        }
    }

    /** Coupon « première commande » à proposer à ce client, s'il y a droit. */
    @Transactional(readOnly = true)
    public Optional<CouponResponse> autoTriggerCouponFor(String trigger, User user) {
        return couponRepository.findFirstByAutoTrueAndAutoTriggerAndStatut(trigger, "actif")
                .filter(c -> {
                    try {
                        assertUsable(c, user);
                        return true;
                    } catch (IllegalArgumentException e) {
                        return false;
                    }
                })
                .map(this::mapToResponse);
    }

    private static String normalize(String code) {
        if (code == null || code.isBlank()) throw new IllegalArgumentException("Code coupon manquant");
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private static List<String> lower(List<String> values) {
        return values == null ? List.of() : values.stream().map(v -> v.trim().toLowerCase(Locale.ROOT)).toList();
    }

    private static boolean inScope(com.ecommerce.entity.Product p, Set<String> cats, Set<String> prods) {
        if (cats.isEmpty() && prods.isEmpty()) return true;
        if (p == null) return false;
        if (prods.contains(String.valueOf(p.getId())) || (p.getNom() != null && prods.contains(p.getNom().toLowerCase(Locale.ROOT)))) {
            return true;
        }
        for (com.ecommerce.entity.Category c = p.getCategory(); c != null; c = c.getParent()) {
            if (c.getNom() != null && cats.contains(c.getNom().toLowerCase(Locale.ROOT))) return true;
            if (cats.contains(String.valueOf(c.getId()))) return true;
        }
        return false;
    }

    // ── Use coupon (record usage) ──────────────────────────────────
    @Transactional
    public void useCoupon(Long couponId, Long userId, double orderAmount) {
        Coupon coupon = findOrThrow(couponId);

        coupon.setUtilisations(coupon.getUtilisations() + 1);
        coupon.setCommandes(coupon.getCommandes() + 1);
        coupon.setRevenus(coupon.getRevenus() + orderAmount);

        // Recalculate conversion
        if (coupon.getLimiteGlobale() > 0) {
            coupon.setConversion((double) coupon.getCommandes() / coupon.getLimiteGlobale() * 100);
        }

        couponRepository.save(coupon);

        // Track per-user usage
        if (userId != null) {
            Optional<CouponUsage> existing = couponUsageRepository.findByCouponIdAndUserId(couponId, userId);
            if (existing.isPresent()) {
                CouponUsage usage = existing.get();
                usage.setCount(usage.getCount() + 1);
                couponUsageRepository.save(usage);
            } else {
                User user = userRepository.findById(userId)
                        .orElseThrow(() -> new IllegalArgumentException("Utilisateur introuvable"));
                CouponUsage usage = CouponUsage.builder()
                        .coupon(coupon)
                        .user(user)
                        .count(1)
                        .build();
                couponUsageRepository.save(usage);
            }
        }
    }

    // ── Stats / KPIs ───────────────────────────────────────────────
    @Transactional(readOnly = true)
    public PromotionStatsResponse getStats() {
        long actifs = couponRepository.countByStatut("actif");
        long total = couponRepository.count();
        Double revenus = couponRepository.sumRevenus();
        Long utilisations = couponRepository.sumUtilisations();
        Double avgConv = couponRepository.avgConversion();

        // Best & worst performing
        List<Coupon> allCoupons = couponRepository.findAll();
        Coupon best = allCoupons.stream()
                .filter(c -> c.getConversion() > 0)
                .max(Comparator.comparingDouble(Coupon::getConversion))
                .orElse(null);
        Coupon worst = allCoupons.stream()
                .filter(c -> !"brouillon".equals(c.getStatut()) && !"planifie".equals(c.getStatut())
                        && c.getUtilisations() > 0)
                .min(Comparator.comparingDouble(Coupon::getConversion))
                .orElse(null);

        return PromotionStatsResponse.builder()
                .couponsActifs(actifs)
                .totalCoupons(total)
                .totalRevenus(revenus != null ? revenus : 0)
                .totalUtilisations(utilisations != null ? utilisations : 0)
                .avgConversion(avgConv != null ? avgConv : 0)
                .bestCouponCode(best != null ? best.getCode() : null)
                .bestCouponConversion(best != null ? best.getConversion() : 0)
                .bestCouponRevenus(best != null ? best.getRevenus() : 0)
                .worstCouponCode(
                        worst != null && (best == null || !worst.getId().equals(best.getId())) ? worst.getCode() : null)
                .worstCouponConversion(
                        worst != null && (best == null || !worst.getId().equals(best.getId())) ? worst.getConversion()
                                : 0)
                .build();
    }

    // ── Helpers ────────────────────────────────────────────────────

    private Coupon findOrThrow(Long id) {
        return couponRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Coupon introuvable avec l'ID: " + id));
    }

    private String computeStatut(String requested, LocalDate dateDebut, LocalDate dateFin) {
        if ("brouillon".equals(requested))
            return "brouillon";
        LocalDate today = LocalDate.now();
        if (dateFin != null && today.isAfter(dateFin))
            return "expire";
        if (dateDebut != null && today.isBefore(dateDebut))
            return "planifie";
        return "actif";
    }

    private String joinList(List<String> items) {
        if (items == null || items.isEmpty())
            return null;
        return String.join(",", items);
    }

    private List<String> splitList(String csv) {
        if (csv == null || csv.isBlank())
            return List.of();
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    private CouponResponse mapToResponse(Coupon c) {
        return CouponResponse.builder()
                .id(c.getId())
                .code(c.getCode())
                .type(c.getType())
                .valeur(c.getValeur())
                .montantMin(c.getMontantMin())
                .dateDebut(c.getDateDebut())
                .dateFin(c.getDateFin())
                .heureDebut(c.getHeureDebut())
                .heureFin(c.getHeureFin())
                .statut(c.getStatut())
                .utilisations(c.getUtilisations())
                .limiteGlobale(c.getLimiteGlobale())
                .limiteClient(c.getLimiteClient())
                .segment(c.getSegment())
                .categories(splitList(c.getCategories()))
                .produits(splitList(c.getProduits()))
                .revenus(c.getRevenus())
                .commandes(c.getCommandes())
                .conversion(c.getConversion())
                .auto(c.isAuto())
                .autoTrigger(c.getAutoTrigger())
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }
}
