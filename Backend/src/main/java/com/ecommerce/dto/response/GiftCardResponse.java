package com.ecommerce.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GiftCardResponse {
    private Long id;
    private String code;
    private Double initialAmount;
    private Double balance;
    private String ownerEmail;
    private String source;
    private String sourceReference;
    private String status;
    private LocalDateTime expiresAt;
    private LocalDateTime createdAt;
}
