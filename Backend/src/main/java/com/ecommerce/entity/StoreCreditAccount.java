package com.ecommerce.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

/** Avoir boutique d'un client (identifié par son e-mail, comme ses commandes et retours). */
@Entity
@Table(name = "store_credit_accounts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StoreCreditAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    @Builder.Default
    private Double balance = 0.0;

    @Version
    private Long version;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
