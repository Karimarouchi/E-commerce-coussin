package com.ecommerce.entity;

import com.ecommerce.enums.GiftCardStatus;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

/** Carte cadeau : un code unique et un solde, utilisable en une ou plusieurs commandes. */
@Entity
@Table(name = "gift_cards", indexes = @Index(name = "idx_gift_card_owner", columnList = "ownerEmail"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GiftCard {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(nullable = false)
    private Double initialAmount;

    @Column(nullable = false)
    private Double balance;

    /** Client à qui la carte a été remise (peut l'offrir : le code suffit pour l'utiliser). */
    private String ownerEmail;

    /** RETOUR (remboursement) ou ADMIN. */
    @Column(nullable = false, length = 20)
    private String source;

    /** Référence d'origine, ex. la référence du retour. */
    private String sourceReference;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private GiftCardStatus status = GiftCardStatus.ACTIVE;

    private LocalDateTime expiresAt;

    /** Verrou optimiste : deux commandes simultanées ne peuvent pas dépenser le même solde. */
    @Version
    private Long version;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
