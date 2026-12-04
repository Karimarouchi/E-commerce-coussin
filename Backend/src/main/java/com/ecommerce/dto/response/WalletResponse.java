package com.ecommerce.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/** Avoir boutique + cartes cadeau d'un client. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WalletResponse {
    private Double storeCreditBalance;
    private List<Transaction> transactions;
    private List<GiftCardResponse> giftCards;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Transaction {
        private Long id;
        private Double amount;
        private Double balanceAfter;
        private String type;
        private String label;
        private String reference;
        private LocalDateTime createdAt;
    }
}
