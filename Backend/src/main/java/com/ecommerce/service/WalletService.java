package com.ecommerce.service;

import com.ecommerce.dto.response.GiftCardResponse;
import com.ecommerce.dto.response.WalletResponse;
import com.ecommerce.entity.GiftCard;
import com.ecommerce.entity.StoreCreditAccount;
import com.ecommerce.entity.StoreCreditTransaction;
import com.ecommerce.enums.GiftCardStatus;
import com.ecommerce.repository.GiftCardRepository;
import com.ecommerce.repository.StoreCreditAccountRepository;
import com.ecommerce.repository.StoreCreditTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Locale;

/**
 * Avoir boutique et cartes cadeau.
 * Tous les montants sont arrondis au millime (3 décimales, comme le dinar).
 */
@Service
@RequiredArgsConstructor
public class WalletService {

    /** Durée de validité d'une carte cadeau émise lors d'un remboursement. */
    public static final int GIFT_CARD_VALIDITY_MONTHS = 12;

    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I
    private static final SecureRandom RANDOM = new SecureRandom();

    private final GiftCardRepository giftCardRepository;
    private final StoreCreditAccountRepository accountRepository;
    private final StoreCreditTransactionRepository transactionRepository;

    public static double money(double value) {
        return Math.round(value * 1000.0) / 1000.0;
    }

    private static String normalizeEmail(String email) {
        if (email == null || email.isBlank()) throw new IllegalArgumentException("E-mail client manquant");
        return email.trim().toLowerCase(Locale.ROOT);
    }

    public static String normalizeCode(String code) {
        return code == null ? "" : code.trim().toUpperCase(Locale.ROOT).replaceAll("\\s+", "");
    }

    // ───────────────────────── Avoir boutique ─────────────────────────

    @Transactional(readOnly = true)
    public double getStoreCreditBalance(String email) {
        return accountRepository.findByEmail(normalizeEmail(email)).map(StoreCreditAccount::getBalance).orElse(0.0);
    }

    /** Crédite l'avoir (remboursement, annulation…). */
    @Transactional
    public StoreCreditTransaction creditStore(String email, double amount, String type, String label, String reference) {
        if (amount <= 0) throw new IllegalArgumentException("Le montant à créditer doit être positif");
        String key = normalizeEmail(email);
        StoreCreditAccount account = accountRepository.findByEmail(key)
                .orElseGet(() -> StoreCreditAccount.builder().email(key).balance(0.0).build());
        account.setBalance(money(account.getBalance() + amount));
        accountRepository.save(account);
        return transactionRepository.save(StoreCreditTransaction.builder()
                .email(key).amount(money(amount)).balanceAfter(account.getBalance())
                .type(type).label(label).reference(reference).build());
    }

    /** Utilise jusqu'à {@code maxAmount} de l'avoir ; renvoie le montant réellement utilisé. */
    @Transactional
    public double spendStoreCredit(String email, double maxAmount, String orderReference) {
        if (maxAmount <= 0) return 0.0;
        String key = normalizeEmail(email);
        StoreCreditAccount account = accountRepository.findByEmail(key).orElse(null);
        if (account == null || account.getBalance() <= 0) return 0.0;
        double used = money(Math.min(account.getBalance(), maxAmount));
        account.setBalance(money(account.getBalance() - used));
        accountRepository.save(account);
        transactionRepository.save(StoreCreditTransaction.builder()
                .email(key).amount(-used).balanceAfter(account.getBalance())
                .type("PAIEMENT_COMMANDE").label("Utilisé pour la commande " + orderReference)
                .reference(orderReference).build());
        return used;
    }

    /** Commande annulée : on recrédite le compte qui avait payé avec son avoir. */
    @Transactional
    public void restoreStoreCreditForOrder(String orderReference, double amount, String fallbackEmail) {
        if (amount <= 0) return;
        String email = transactionRepository.findFirstByReferenceAndTypeOrderByIdDesc(orderReference, "PAIEMENT_COMMANDE")
                .map(StoreCreditTransaction::getEmail)
                .orElse(fallbackEmail);
        creditStore(email, amount, "ANNULATION_COMMANDE",
                "Commande " + orderReference + " annulée — avoir restitué", orderReference);
    }

    // ───────────────────────── Cartes cadeau ─────────────────────────

    @Transactional
    public GiftCard issueGiftCard(String ownerEmail, double amount, String source, String sourceReference) {
        if (amount <= 0) throw new IllegalArgumentException("Le montant de la carte cadeau doit être positif");
        String code;
        do {
            code = generateCode();
        } while (giftCardRepository.existsByCode(code));
        return giftCardRepository.save(GiftCard.builder()
                .code(code)
                .initialAmount(money(amount))
                .balance(money(amount))
                .ownerEmail(ownerEmail == null ? null : normalizeEmail(ownerEmail))
                .source(source)
                .sourceReference(sourceReference)
                .status(GiftCardStatus.ACTIVE)
                .expiresAt(LocalDateTime.now().plusMonths(GIFT_CARD_VALIDITY_MONTHS))
                .build());
    }

    /** Carte utilisable maintenant, sinon une erreur lisible par le client. */
    @Transactional(readOnly = true)
    public GiftCard requireUsableGiftCard(String rawCode) {
        String code = normalizeCode(rawCode);
        GiftCard card = giftCardRepository.findByCode(code)
                .orElseThrow(() -> new IllegalArgumentException("Carte cadeau introuvable. Vérifiez le code."));
        if (card.getStatus() == GiftCardStatus.DESACTIVEE) throw new IllegalArgumentException("Cette carte cadeau est désactivée.");
        if (card.getExpiresAt() != null && card.getExpiresAt().isBefore(LocalDateTime.now()))
            throw new IllegalArgumentException("Cette carte cadeau a expiré.");
        if (card.getBalance() <= 0 || card.getStatus() == GiftCardStatus.EPUISEE)
            throw new IllegalArgumentException("Cette carte cadeau a déjà été entièrement utilisée.");
        return card;
    }

    /** Débite jusqu'à {@code maxAmount} de la carte ; renvoie le montant utilisé. */
    @Transactional
    public double redeemGiftCard(String rawCode, double maxAmount) {
        GiftCard card = requireUsableGiftCard(rawCode);
        if (maxAmount <= 0) return 0.0;
        double used = money(Math.min(card.getBalance(), maxAmount));
        card.setBalance(money(card.getBalance() - used));
        if (card.getBalance() <= 0) card.setStatus(GiftCardStatus.EPUISEE);
        giftCardRepository.save(card);
        return used;
    }

    /** Remet un montant sur une carte (commande annulée). */
    @Transactional
    public void restoreGiftCard(String rawCode, double amount) {
        if (amount <= 0) return;
        giftCardRepository.findByCode(normalizeCode(rawCode)).ifPresent(card -> {
            card.setBalance(money(Math.min(card.getInitialAmount(), card.getBalance() + amount)));
            if (card.getStatus() == GiftCardStatus.EPUISEE && card.getBalance() > 0) card.setStatus(GiftCardStatus.ACTIVE);
            giftCardRepository.save(card);
        });
    }

    // ───────────────────────── Lecture ─────────────────────────

    @Transactional(readOnly = true)
    public WalletResponse getWallet(String email) {
        String key = normalizeEmail(email);
        return WalletResponse.builder()
                .storeCreditBalance(getStoreCreditBalance(key))
                .transactions(transactionRepository.findTop50ByEmailOrderByCreatedAtDesc(key).stream()
                        .map(t -> WalletResponse.Transaction.builder()
                                .id(t.getId()).amount(t.getAmount()).balanceAfter(t.getBalanceAfter())
                                .type(t.getType()).label(t.getLabel()).reference(t.getReference())
                                .createdAt(t.getCreatedAt()).build())
                        .toList())
                .giftCards(giftCardRepository.findByOwnerEmailIgnoreCaseOrderByCreatedAtDesc(key).stream()
                        .map(WalletService::toResponse).toList())
                .build();
    }

    public static GiftCardResponse toResponse(GiftCard c) {
        String status = c.getStatus().name();
        if (c.getStatus() == GiftCardStatus.ACTIVE && c.getExpiresAt() != null && c.getExpiresAt().isBefore(LocalDateTime.now())) {
            status = "EXPIREE";
        }
        return GiftCardResponse.builder()
                .id(c.getId()).code(c.getCode()).initialAmount(c.getInitialAmount()).balance(c.getBalance())
                .ownerEmail(c.getOwnerEmail()).source(c.getSource()).sourceReference(c.getSourceReference())
                .status(status).expiresAt(c.getExpiresAt()).createdAt(c.getCreatedAt())
                .build();
    }

    private static String generateCode() {
        StringBuilder sb = new StringBuilder("MALOO");
        for (int group = 0; group < 3; group++) {
            sb.append('-');
            for (int i = 0; i < 4; i++) sb.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
        }
        return sb.toString();
    }
}
