package com.ecommerce.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "home_reassurance")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HomeReassurance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String icon;
    private String title;

    @Column(columnDefinition = "TEXT")
    private String text;

    @Builder.Default
    @Column(name = "display_order")
    private int displayOrder = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "home_content_id", nullable = false)
    private HomeContent homeContent;
}
