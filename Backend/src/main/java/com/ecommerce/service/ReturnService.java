package com.ecommerce.service;

import com.ecommerce.dto.request.ReturnRequestDTO;
import com.ecommerce.dto.response.ReturnResponse;
import com.ecommerce.entity.Order;
import com.ecommerce.entity.OrderItem;
import com.ecommerce.entity.ReturnRequest;
import com.ecommerce.entity.GiftCard;
import com.ecommerce.entity.StoreCreditTransaction;
import com.ecommerce.enums.RefundMethod;
import com.ecommerce.enums.ReturnStatus;
import com.ecommerce.repository.OrderRepository;
import com.ecommerce.repository.ReturnRequestRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Random;

@Service
@RequiredArgsConstructor
public class ReturnService {

    private final ReturnRequestRepository returnRequestRepository;
    private final OrderRepository orderRepository;
    private final WalletService walletService;
    private final ReturnPolicyService returnPolicyService;

    @Transactional
    public ReturnResponse createReturn(String userEmail, ReturnRequestDTO dto) {
        Order order = orderRepository.findById(dto.getOrderId())
                .orElseThrow(() -> new RuntimeException("Commande introuvable"));

        // Check ownership: match by email OR by linked user email
        boolean ownsOrder = order.getEmail().equalsIgnoreCase(userEmail)
                || (order.getUser() != null && order.getUser().getEmail().equalsIgnoreCase(userEmail));
        if (!ownsOrder) {
            throw new RuntimeException("Cette commande ne vous appartient pas");
        }
        // Seule une commande livrée (donc payée) peut faire l'objet d'un retour
        if (order.getStatus() != com.ecommerce.enums.OrderStatus.LIVREE) {
            throw new IllegalArgumentException("Un retour n'est possible que pour une commande livrée.");
        }
        if (!returnPolicyService.isOpen(order)) {
            int days = returnPolicyService.periodDays();
            throw new IllegalArgumentException(days == 0
                    ? "Les retours ne sont pas acceptés pour le moment."
                    : "Le délai de retour de " + days + " jours après la livraison est dépassé.");
        }
        String raison = dto.getRaison().trim();
        if (raison.length() > 200) throw new IllegalArgumentException("Raison trop longue.");
        String commentaire = dto.getCommentaire() == null ? null : dto.getCommentaire().trim();
        if (commentaire != null && commentaire.length() > 2000) {
            throw new IllegalArgumentException("Commentaire trop long (2000 caractères maximum).");
        }
        String photo1 = checkPhoto(dto.getPhoto1());
        String photo2 = checkPhoto(dto.getPhoto2());

        if (returnRequestRepository.existsByOrderIdAndOrderItemId(dto.getOrderId(), dto.getOrderItemId())) {
            throw new RuntimeException("Une demande de retour existe déjà pour cet article");
        }

        OrderItem item = order.getItems().stream()
                .filter(i -> i.getId().equals(dto.getOrderItemId()))
                .findFirst()
                .orElseThrow(() -> new RuntimeException("Article introuvable dans la commande"));

        String ref = "RET-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"))
                + "-" + (new Random().nextInt(9000) + 1000);

        ReturnRequest rr = ReturnRequest.builder()
                .reference(ref)
                .order(order)
                .orderItemId(item.getId())
                .productId(item.getProductId())
                .productName(item.getProductName())
                .productImage(item.getImage())
                .amount(paidShare(order, item))
                .customerName(order.getFirstName() + " " + order.getLastName())
                .customerEmail(order.getEmail())
                .raison(raison)
                .commentaire(commentaire)
                .photo1(photo1)
                .photo2(photo2)
                .status(ReturnStatus.EN_ATTENTE)
                .build();

        ReturnRequest saved = returnRequestRepository.save(rr);
        return mapToResponse(saved);
    }

    public List<ReturnResponse> getAllReturns() {
        return returnRequestRepository.findAllByOrderByCreatedAtDesc()
                .stream().map(this::mapToResponse).toList();
    }

    public List<ReturnResponse> getMyReturns(String email) {
        return returnRequestRepository.findByCustomerEmailOrderByCreatedAtDesc(email)
                .stream().map(this::mapToResponse).toList();
    }

    /**
     * Change le statut. Passer à REMBOURSE exécute le remboursement :
     * AVOIR crédite le compte du client, CARTE_CADEAU génère une carte à son nom,
     * MODE_ORIGINAL / VIREMENT sont enregistrés (paiement fait hors du site).
     * Un retour remboursé est définitif : impossible de le rembourser deux fois.
     */
    @Transactional
    public ReturnResponse updateStatus(Long id, String newStatus, String refundMethod, Double refundAmount) {
        ReturnRequest rr = returnRequestRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Demande de retour introuvable"));
        ReturnStatus target;
        try {
            target = ReturnStatus.valueOf(newStatus);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new IllegalArgumentException("Statut invalide : " + newStatus);
        }
        if (rr.getStatus() == ReturnStatus.REMBOURSE) {
            if (target == ReturnStatus.REMBOURSE) throw new IllegalArgumentException("Ce retour a déjà été remboursé.");
            throw new IllegalArgumentException("Un retour remboursé ne peut plus changer de statut.");
        }

        if (target == ReturnStatus.REMBOURSE) {
            RefundMethod method = RefundMethod.parse(refundMethod);
            double max = rr.getAmount() == null ? 0.0 : rr.getAmount();
            double amount = refundAmount == null ? max : refundAmount;
            if (amount <= 0) throw new IllegalArgumentException("Le montant remboursé doit être supérieur à 0.");
            if (amount > max + 0.0005) throw new IllegalArgumentException(
                    String.format(java.util.Locale.FRANCE, "Le montant ne peut pas dépasser %.2f DT (montant de l'article).", max));
            amount = WalletService.money(amount);

            // Le compte du client si la commande y est liée, sinon l'e-mail de la commande
            String walletEmail = rr.getOrder().getUser() != null && rr.getOrder().getUser().getEmail() != null
                    ? rr.getOrder().getUser().getEmail() : rr.getCustomerEmail();
            String reference = null;
            switch (method) {
                case AVOIR -> {
                    StoreCreditTransaction tx = walletService.creditStore(walletEmail, amount,
                            "REMBOURSEMENT_RETOUR", "Remboursement du retour " + rr.getReference()
                                    + " — " + rr.getProductName(), rr.getReference());
                    reference = "AVOIR-" + tx.getId();
                }
                case CARTE_CADEAU -> {
                    GiftCard card = walletService.issueGiftCard(walletEmail, amount, "RETOUR", rr.getReference());
                    reference = card.getCode();
                }
                default -> { /* paiement effectué hors du site */ }
            }
            rr.setRefundMethod(method.name());
            rr.setRefundAmount(amount);
            rr.setRefundReference(reference);
            rr.setRefundedAt(LocalDateTime.now());
        }

        rr.setStatus(target);
        return mapToResponse(returnRequestRepository.save(rr));
    }

    /** Taille maximale d'une photo de preuve (en caractères base64, ≈ 3 Mo d'image). */
    private static final int MAX_PHOTO_CHARS = 4_000_000;
    private static final java.util.regex.Pattern PHOTO_DATA_URL =
            java.util.regex.Pattern.compile("^data:image/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\\s]+$");

    /**
     * Une preuve doit être une image encodée (data:image/...;base64) : pas d'URL arbitraire
     * (javascript:, lien externe de pistage…) qui serait ensuite ouverte dans le back-office.
     */
    private static String checkPhoto(String photo) {
        if (photo == null || photo.isBlank()) return null;
        if (photo.length() > MAX_PHOTO_CHARS) {
            throw new IllegalArgumentException("Photo trop lourde (3 Mo maximum).");
        }
        if (!PHOTO_DATA_URL.matcher(photo).matches()) {
            throw new IllegalArgumentException("Format de photo non pris en charge (JPEG, PNG, WebP ou GIF).");
        }
        return photo;
    }

    /**
     * Ce que le client a réellement payé pour cet article : son montant moins sa part
     * de la remise coupon (répartie au prorata), pour ne jamais rembourser plus que l'encaissé.
     */
    private static double paidShare(Order order, OrderItem item) {
        double line = item.getLineTotal() == null ? 0.0 : item.getLineTotal();
        double subtotal = order.getSubtotal() == null ? 0.0 : order.getSubtotal();
        double discount = order.getCouponDiscount() == null ? 0.0 : order.getCouponDiscount();
        if (subtotal <= 0 || discount <= 0) return WalletService.money(line);
        return WalletService.money(Math.max(0.0, line - discount * (line / subtotal)));
    }

    private ReturnResponse mapToResponse(ReturnRequest rr) {
        return ReturnResponse.builder()
                .id(rr.getId())
                .reference(rr.getReference())
                .orderId(rr.getOrder().getId())
                .orderReference(rr.getOrder().getReference())
                .orderItemId(rr.getOrderItemId())
                .productId(rr.getProductId())
                .productName(rr.getProductName())
                .productImage(rr.getProductImage())
                .amount(rr.getAmount())
                .customerName(rr.getCustomerName())
                .customerEmail(rr.getCustomerEmail())
                .raison(rr.getRaison())
                .commentaire(rr.getCommentaire())
                .photo1(rr.getPhoto1())
                .photo2(rr.getPhoto2())
                .status(rr.getStatus().name())
                .refundMethod(rr.getRefundMethod())
                .refundMethodLabel(rr.getRefundMethod() == null ? null : RefundMethod.parse(rr.getRefundMethod()).getLabel())
                .refundAmount(rr.getRefundAmount())
                .refundReference(rr.getRefundReference())
                .refundedAt(rr.getRefundedAt())
                .createdAt(rr.getCreatedAt())
                .updatedAt(rr.getUpdatedAt())
                .build();
    }
}
