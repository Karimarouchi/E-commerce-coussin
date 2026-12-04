package com.ecommerce.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/** Mouvement sur l'avoir : positif = crédit, négatif = utilisation. */
@Entity
@Table(name = "store_credit_transactions", indexes = @Index(name = "idx_credit_tx_email", columnList = "email"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StoreCreditTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false)
    private Double amount;

    @Column(nullable = false)
    private Double balanceAfter;

    /** REMBOURSEMENT_RETOUR, PAIEMENT_COMMANDE, ANNULATION_COMMANDE */
    @Column(nullable = false, length = 30)
    private String type;

    @Column(nullable = false)
    private String label;

    private String reference;

    @CreationTimestamp
    private LocalDateTime createdAt;
}
