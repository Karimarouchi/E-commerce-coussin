package com.ecommerce.service;

import com.ecommerce.dto.request.OrderItemRequest;
import com.ecommerce.dto.request.OrderRequest;
import com.ecommerce.dto.response.OrderItemResponse;
import com.ecommerce.dto.response.OrderResponse;
import com.ecommerce.entity.Order;
import com.ecommerce.entity.OrderItem;
import com.ecommerce.entity.Product;
import com.ecommerce.entity.ShippingZone;
import com.ecommerce.entity.TvaConfig;
import com.ecommerce.entity.Coupon;
import com.ecommerce.entity.User;
import com.ecommerce.enums.OrderStatus;
import com.ecommerce.enums.PaymentMethod;
import com.ecommerce.repository.OrderRepository;
import com.ecommerce.repository.ProductRepository;
import com.ecommerce.repository.ShippingZoneRepository;
import com.ecommerce.repository.TvaConfigRepository;
import com.ecommerce.repository.CouponRepository;
import com.ecommerce.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final ShippingZoneRepository shippingZoneRepository;
    private final ReturnPolicyService returnPolicyService;
    private final TvaConfigRepository tvaConfigRepository;
    private final CouponRepository couponRepository;
    private final CouponService couponService;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final AdminNotificationService adminNotificationService;
    private final WalletService walletService;
    private final com.ecommerce.repository.ReturnRequestRepository returnRequestRepository;

    /** Nombre maximal de lignes et de pièces par ligne dans une commande. */
    private static final int MAX_LINES = 50;
    private static final int MAX_QUANTITY_PER_LINE = 50;

    /**
     * Passe une commande pour le client authentifié.
     * Tout ce qui a une valeur (prix, nom, image, frais de port, remise, propriétaire) est
     * recalculé ici à partir du catalogue : les montants envoyés par le navigateur servent
     * seulement à vérifier que le client a vu le bon prix.
     *
     * @param customerEmail e-mail du client authentifié (obligatoire).
     */
    @Transactional
    public OrderResponse createOrder(OrderRequest req, String customerEmail) {
        if (customerEmail == null || customerEmail.isBlank()) {
            throw new IllegalArgumentException("Connectez-vous pour passer commande.");
        }
        User customer = userRepository.findByEmailIgnoreCase(customerEmail)
                .orElseThrow(() -> new IllegalArgumentException("Compte introuvable. Reconnectez-vous."));

        // 1. Zone de livraison : déduite du gouvernorat (le client ne choisit pas un tarif moins cher)
        ShippingZone zone = resolveShippingZone(req.getGouvernorat());

        // 2. TVA config
        TvaConfig tvaConfig = tvaConfigRepository.findAll().stream().findFirst()
                .orElse(TvaConfig.builder().build());
        double tvaRate = (tvaConfig.getTvaActive() != null && tvaConfig.getTvaActive()) ? tvaConfig.getTauxDefaut()
                : 0.0;

        // 3. Moyen de paiement : seul le paiement à la livraison existe (aucune passerelle carte)
        PaymentMethod paymentMethod;
        try {
            paymentMethod = PaymentMethod.valueOf(req.getPaymentMethod());
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new IllegalArgumentException("Mode de paiement invalide: " + req.getPaymentMethod());
        }
        if (paymentMethod != PaymentMethod.ESPECES_LIVRAISON) {
            throw new IllegalArgumentException("Le paiement par carte n'est pas disponible : choisissez le paiement à la livraison.");
        }

        if (req.getItems().size() > MAX_LINES) {
            throw new IllegalArgumentException("Trop d'articles dans une seule commande.");
        }

        // 4. Build order — rattachée au compte connecté, jamais à un userId fourni par le navigateur
        Order order = Order.builder()
                .reference(generateReference())
                .email(customer.getEmail())
                .firstName(clip(req.getFirstName().trim(), 100))
                .lastName(clip(req.getLastName().trim(), 100))
                .phone(clip(req.getPhone(), 30))
                .address(clip(req.getAddress().trim(), 255))
                .city(clip(req.getCity().trim(), 100))
                .postalCode(clip(req.getPostalCode().trim(), 20))
                .gouvernorat(clip(req.getGouvernorat(), 100))
                .shippingZoneName(zone.getNom())
                .shippingCost(zone.getCout())
                .paymentMethod(paymentMethod)
                .tvaRate(tvaRate)
                .status(OrderStatus.EN_ATTENTE)
                .user(customer)
                .build();

        // 5. Lignes : produit, prix et image viennent du catalogue
        double subtotal = 0.0;
        java.util.Map<Long, Integer> quantities = new java.util.HashMap<>();
        java.util.Map<Long, Product> products = new java.util.HashMap<>();
        for (OrderItemRequest itemReq : req.getItems()) {
            int quantity = itemReq.getQuantity();
            if (quantity < 1 || quantity > MAX_QUANTITY_PER_LINE) {
                throw new IllegalArgumentException("Quantité invalide.");
            }
            Product product = products.computeIfAbsent(itemReq.getProductId(), id -> productRepository.findById(id)
                    .orElseThrow(() -> new IllegalArgumentException("Un article de votre panier n'existe plus.")));
            if (!CheckoutPricing.isPurchasable(product)) {
                throw new IllegalArgumentException(product.getNom() + " n'est plus disponible à la vente.");
            }

            double unitPrice = CheckoutPricing.unitPrice(product, itemReq.getColor(), itemReq.getSize());
            if (itemReq.getUnitPrice() != null && Math.abs(itemReq.getUnitPrice() - unitPrice) > 0.01) {
                throw new IllegalArgumentException(String.format(java.util.Locale.FRANCE,
                        "Le prix de %s est maintenant de %.2f DT. Retirez-le puis ajoutez-le à nouveau à votre panier.",
                        product.getNom(), unitPrice));
            }

            int totalQty = quantities.merge(product.getId(), quantity, Integer::sum);
            if (product.getStock() < totalQty) {
                throw new IllegalArgumentException(product.getStock() <= 0
                        ? product.getNom() + " est épuisé."
                        : String.format("Stock insuffisant pour %s (%d disponible%s).",
                                product.getNom(), product.getStock(), product.getStock() > 1 ? "s" : ""));
            }

            double lineTotal = WalletService.money(unitPrice * quantity);
            OrderItem item = OrderItem.builder()
                    .order(order)
                    .productId(product.getId())
                    .productName(product.getNom())
                    .productSlug(product.getSlug())
                    .color(clip(itemReq.getColor(), 100))
                    .size(clip(itemReq.getSize(), 100))
                    .image(CheckoutPricing.safeImage(product, itemReq.getImage()))
                    .unitPrice(unitPrice)
                    .quantity(quantity)
                    .lineTotal(lineTotal)
                    .build();
            order.getItems().add(item);
            subtotal += lineTotal;
        }
        subtotal = WalletService.money(subtotal);

        // 6. Coupon : toutes les règles (dates, limites, minimum, segment, périmètre) vérifiées ici
        double couponDiscount = 0.0;
        String couponCode = null;
        boolean freeShipping = false;
        if (req.getCouponCode() != null && !req.getCouponCode().isBlank()) {
            CouponService.AppliedCoupon applied = couponService.applyToOrder(req.getCouponCode(), customer, order.getItems(), products);
            couponCode = applied.code();
            couponDiscount = applied.discount();
            freeShipping = applied.freeShipping();
        }
        double shippingCost = freeShipping ? 0.0 : zone.getCout();
        order.setShippingCost(shippingCost);

        double subtotalAfterCoupon = WalletService.money(subtotal - couponDiscount);

        // Record coupon usage (same transaction: rolled back if the order fails)
        if (couponCode != null) {
            Coupon coupon = couponRepository.findByCode(couponCode).orElseThrow();
            couponService.useCoupon(coupon.getId(), customer.getId(), subtotalAfterCoupon);
        }

        // 7. Calculate totals (TVA is INCLUDED in selling price — prices are TTC)
        double tvaAmount = Math.round(subtotalAfterCoupon * tvaRate) / 100.0;
        double total = WalletService.money(subtotalAfterCoupon + shippingCost); // TVA already in subtotal

        order.setCouponCode(couponCode);
        order.setCouponDiscount(couponDiscount);
        order.setSubtotal(subtotal);
        order.setTvaAmount(tvaAmount);
        order.setTotal(total);

        // 7b. Carte cadeau puis avoir boutique, déduits du total (livraison comprise)
        double remaining = total;
        if (req.getGiftCardCode() != null && !req.getGiftCardCode().isBlank()) {
            double used = walletService.redeemGiftCard(req.getGiftCardCode(), remaining);
            order.setGiftCardCode(WalletService.normalizeCode(req.getGiftCardCode()));
            order.setGiftCardAmount(used);
            remaining = WalletService.money(remaining - used);
        }
        if (Boolean.TRUE.equals(req.getUseStoreCredit())) {
            if (customerEmail == null) {
                throw new IllegalArgumentException("Connectez-vous pour utiliser votre avoir.");
            }
            double used = walletService.spendStoreCredit(customerEmail, remaining, order.getReference());
            order.setStoreCreditAmount(used);
            remaining = WalletService.money(remaining - used);
        }
        order.setAmountDue(Math.max(0.0, remaining));

        Order saved = orderRepository.save(order);

        // 8. Decrement stock for each ordered product
        for (OrderItem item : saved.getItems()) {
            if (item.getProductId() != null) {
                productRepository.findById(item.getProductId()).ifPresent(product -> {
                    int newStock = Math.max(0, product.getStock() - item.getQuantity());
                    product.setStock(newStock);
                    productRepository.save(product);
                });
            }
        }

        // 9. Notify back-office
        adminNotificationService.notifyNewOrder(saved);

        return mapToResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrders() {
        return orderRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::mapToResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersByEmail(String email) {
        return orderRepository.findByEmailOrderByCreatedAtDesc(email).stream()
                .map(this::mapToResponse).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(Long id) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Commande introuvable"));
        return mapToResponse(order);
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderByReference(String reference) {
        Order order = orderRepository.findByReference(reference)
                .orElseThrow(() -> new IllegalArgumentException("Commande introuvable"));
        return mapToResponse(order);
    }

    @Transactional
    public OrderResponse updateOrderStatus(Long id, String statusStr) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Commande introuvable"));
        OrderStatus previousStatus = order.getStatus();
        OrderStatus newStatus;
        try {
            newStatus = OrderStatus.valueOf(statusStr);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Statut invalide: " + statusStr);
        }
        if (previousStatus == newStatus) {
            return mapToResponse(order);
        }
        // Une commande annulée ou remboursée est close : la rouvrir permettrait de restituer
        // deux fois le stock, la carte cadeau et l'avoir.
        if (previousStatus == OrderStatus.ANNULEE || previousStatus == OrderStatus.REMBOURSEE) {
            throw new IllegalArgumentException("Cette commande est close (" + previousStatus.name().toLowerCase()
                    + ") : son statut ne peut plus changer.");
        }
        if (newStatus == OrderStatus.ANNULEE
                && returnRequestRepository.existsByOrderIdAndStatus(order.getId(), com.ecommerce.enums.ReturnStatus.REMBOURSE)) {
            throw new IllegalArgumentException("Un article de cette commande a déjà été remboursé : elle ne peut plus être annulée.");
        }
        order.setStatus(newStatus);
        if (newStatus == OrderStatus.LIVREE) {
            order.setDeliveredAt(LocalDateTime.now()); // départ du délai de retour
        }

        // Restore stock when an order is cancelled (only if it wasn't already
        // cancelled)
        if (newStatus == OrderStatus.ANNULEE && previousStatus != OrderStatus.ANNULEE) {
            // Rendre au client ce qu'il a payé en carte cadeau / avoir
            if (order.getGiftCardCode() != null && order.getGiftCardAmount() != null && order.getGiftCardAmount() > 0) {
                walletService.restoreGiftCard(order.getGiftCardCode(), order.getGiftCardAmount());
            }
            if (order.getStoreCreditAmount() != null && order.getStoreCreditAmount() > 0) {
                walletService.restoreStoreCreditForOrder(order.getReference(), order.getStoreCreditAmount(), order.getEmail());
            }
            for (OrderItem item : order.getItems()) {
                if (item.getProductId() != null) {
                    productRepository.findById(item.getProductId()).ifPresent(product -> {
                        product.setStock(product.getStock() + item.getQuantity());
                        productRepository.save(product);
                    });
                }
            }
        }

        return mapToResponse(orderRepository.save(order));
    }

    // ── Helpers ──

    private static String clip(String value, int max) {
        if (value == null) return null;
        return value.length() > max ? value.substring(0, max) : value;
    }

    /** Zone ouverte qui couvre le gouvernorat (même règle que le panier). */
    private ShippingZone resolveShippingZone(String gouvernorat) {
        if (gouvernorat == null || gouvernorat.isBlank()) {
            throw new IllegalArgumentException("Choisissez votre gouvernorat.");
        }
        String wanted = gouvernorat.trim().toLowerCase(java.util.Locale.ROOT);
        return shippingZoneRepository.findAllByOrderByIdAsc().stream()
                .filter(z -> "Ouverte".equals(z.getStatut()) && z.getRegions() != null)
                .filter(z -> java.util.Arrays.stream(z.getRegions().split(","))
                        .map(r -> r.trim().toLowerCase(java.util.Locale.ROOT))
                        .anyMatch(wanted::equals))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Aucune zone de livraison ne couvre « " + gouvernorat.trim() + " » pour le moment."));
    }

    private String generateReference() {
        String ts = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        int rand = ThreadLocalRandom.current().nextInt(1000, 9999);
        return "CMD-" + ts + "-" + rand;
    }

    private OrderResponse mapToResponse(Order o) {
        List<OrderItemResponse> items = o.getItems().stream().map(i -> OrderItemResponse.builder()
                .id(i.getId())
                .productId(i.getProductId())
                .productName(i.getProductName())
                .productSlug(i.getProductSlug())
                .color(i.getColor())
                .size(i.getSize())
                .image(i.getImage())
                .unitPrice(i.getUnitPrice())
                .quantity(i.getQuantity())
                .lineTotal(i.getLineTotal())
                .build()).toList();

        return OrderResponse.builder()
                .id(o.getId())
                .reference(o.getReference())
                .email(o.getEmail())
                .firstName(o.getFirstName())
                .lastName(o.getLastName())
                .phone(o.getPhone())
                .address(o.getAddress())
                .city(o.getCity())
                .postalCode(o.getPostalCode())
                .gouvernorat(o.getGouvernorat())
                .shippingZoneName(o.getShippingZoneName())
                .shippingCost(o.getShippingCost())
                .subtotal(o.getSubtotal())
                .tvaRate(o.getTvaRate())
                .tvaAmount(o.getTvaAmount())
                .total(o.getTotal())
                .couponCode(o.getCouponCode())
                .couponDiscount(o.getCouponDiscount())
                .giftCardCode(o.getGiftCardCode())
                .giftCardAmount(o.getGiftCardAmount() == null ? 0.0 : o.getGiftCardAmount())
                .storeCreditAmount(o.getStoreCreditAmount() == null ? 0.0 : o.getStoreCreditAmount())
                .amountDue(o.getAmountDue() == null ? o.getTotal() : o.getAmountDue())
                .paymentMethod(o.getPaymentMethod().name())
                .status(o.getStatus().name())
                .items(items)
                .createdAt(o.getCreatedAt())
                .deliveredAt(o.getStatus() == OrderStatus.LIVREE ? ReturnPolicyService.deliveredAt(o) : null)
                .returnDeadline(returnPolicyService.deadlineFor(o))
                .returnOpen(returnPolicyService.isOpen(o))
                .build();
    }
}
