package com.ecommerce.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Singleton row holding editable homepage copy (manifesto + newsletter).
 * Benefits live in {@link HomeBenefit} and cascade from here.
 */
@Entity
@Table(name = "home_content")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HomeContent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "manifesto_title")
    private String manifestoTitle;

    @Column(name = "manifesto_body", columnDefinition = "TEXT")
    private String manifestoBody;

    @Column(name = "manifesto_quote", columnDefinition = "TEXT")
    private String manifestoQuote;

    @Column(name = "manifesto_cta_text")
    private String manifestoCtaText;

    @Column(name = "manifesto_cta_link")
    private String manifestoCtaLink;

    @Column(name = "manifesto_image_url", columnDefinition = "TEXT")
    private String manifestoImageUrl;

    @Column(name = "manifesto_caption_title")
    private String manifestoCaptionTitle;

    @Column(name = "manifesto_caption_text", columnDefinition = "TEXT")
    private String manifestoCaptionText;

    @Column(name = "newsletter_title")
    private String newsletterTitle;

    @Column(name = "newsletter_subtitle", columnDefinition = "TEXT")
    private String newsletterSubtitle;

    @Column(name = "newsletter_placeholder")
    private String newsletterPlaceholder;

    @Column(name = "newsletter_button_text")
    private String newsletterButtonText;

    @Column(name = "promo_bar_text")
    private String promoBarText;

    @Column(name = "hero_eyebrow")
    private String heroEyebrow;

    @Column(name = "hero_secondary_cta_text")
    private String heroSecondaryCtaText;

    @Column(name = "hero_secondary_cta_link")
    private String heroSecondaryCtaLink;

    @Column(name = "hero_note_title")
    private String heroNoteTitle;

    @Column(name = "hero_note_subtitle")
    private String heroNoteSubtitle;

    @Column(name = "hero_badge_title")
    private String heroBadgeTitle;

    @Column(name = "hero_badge_subtitle")
    private String heroBadgeSubtitle;

    @Column(name = "hero_pill_title")
    private String heroPillTitle;

    @Column(name = "hero_pill_text", columnDefinition = "TEXT")
    private String heroPillText;

    @Column(name = "universes_eyebrow")
    private String universesEyebrow;

    @Column(name = "universes_title")
    private String universesTitle;

    @Column(name = "universes_intro", columnDefinition = "TEXT")
    private String universesIntro;

    @Column(name = "products_eyebrow")
    private String productsEyebrow;

    @Column(name = "products_title")
    private String productsTitle;

    @Column(name = "look_eyebrow")
    private String lookEyebrow;

    @Column(name = "look_title")
    private String lookTitle;

    @Column(name = "look_image_url", columnDefinition = "TEXT")
    private String lookImageUrl;

    @Builder.Default
    @OneToMany(mappedBy = "homeContent", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("displayOrder ASC, id ASC")
    private List<HomeBenefit> benefits = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "homeContent", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("displayOrder ASC, id ASC")
    private List<HomeReassurance> reassurance = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "homeContent", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("displayOrder ASC, id ASC")
    private List<HomeFeaturedProduct> featuredProducts = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "homeContent", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("displayOrder ASC, id ASC")
    private List<HomeLookHotspot> lookHotspots = new ArrayList<>();

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
