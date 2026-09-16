package com.ecommerce.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "home_benefits")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HomeBenefit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Material Symbols outlined icon name, e.g. "eco". */
    private String icon;

    private String title;

    @Column(columnDefinition = "TEXT")
    private String text;

    private String caption;

    @Builder.Default
    @Column(name = "display_order")
    private int displayOrder = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "home_content_id", nullable = false)
    private HomeContent homeContent;
}
