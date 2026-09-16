package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class HomeContentResponse {
    private Long id;
    private String manifestoTitle;
    private String manifestoBody;
    private String manifestoQuote;
    private String manifestoCtaText;
    private String manifestoCtaLink;
    private String manifestoImageUrl;
    private String manifestoCaptionTitle;
    private String manifestoCaptionText;
    private String newsletterTitle;
    private String newsletterSubtitle;
    private String newsletterPlaceholder;
    private String newsletterButtonText;
    private String promoBarText;
    private String heroEyebrow;
    private String heroSecondaryCtaText;
    private String heroSecondaryCtaLink;
    private String heroNoteTitle;
    private String heroNoteSubtitle;
    private String heroBadgeTitle;
    private String heroBadgeSubtitle;
    private String heroPillTitle;
    private String heroPillText;
    private String universesEyebrow;
    private String universesTitle;
    private String universesIntro;
    private String productsEyebrow;
    private String productsTitle;
    private String lookEyebrow;
    private String lookTitle;
    private String lookImageUrl;
    private List<HomeBenefitResponse> benefits;
    private List<HomeReassuranceResponse> reassurance;
    private List<ProductResponse> featuredProducts;
    private List<Long> featuredProductIds;
    private List<HomeLookHotspotResponse> lookHotspots;
}
