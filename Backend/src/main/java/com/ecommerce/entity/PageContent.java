package com.ecommerce.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Contenu éditable d'une page du Front Office (boutique, fiche produit, panier, connexion…).
 * Une ligne par page ; les champs vivent dans un document JSON pour que chaque page
 * puisse évoluer sans migration. Les valeurs par défaut sont définies côté Front Office.
 */
@Entity
@Table(name = "page_content")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PageContent {

    @Id
    @Column(name = "page_key", length = 40)
    private String pageKey;

    @Column(name = "data", columnDefinition = "TEXT", nullable = false)
    private String data;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = LocalDateTime.now();
    }
}
