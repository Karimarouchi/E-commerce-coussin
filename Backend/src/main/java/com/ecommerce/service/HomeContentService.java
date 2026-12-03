package com.ecommerce.service;

import com.ecommerce.dto.request.HomeBenefitRequest;
import com.ecommerce.dto.request.HomeContentRequest;
import com.ecommerce.dto.request.HomeLookHotspotRequest;
import com.ecommerce.dto.request.HomeReassuranceRequest;
import com.ecommerce.dto.response.HomeBenefitResponse;
import com.ecommerce.dto.response.HomeContentResponse;
import com.ecommerce.dto.response.HomeLookHotspotResponse;
import com.ecommerce.dto.response.HomeReassuranceResponse;
import com.ecommerce.dto.response.ProductResponse;
import com.ecommerce.entity.HomeBenefit;
import com.ecommerce.entity.HomeContent;
import com.ecommerce.entity.HomeFeaturedProduct;
import com.ecommerce.entity.HomeLookHotspot;
import com.ecommerce.entity.HomeReassurance;
import com.ecommerce.repository.HomeContentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class HomeContentService {

    private static final int MAX_FEATURED = 12;

    private final HomeContentRepository repository;
    private final ProductService productService;

    @Transactional
    public HomeContentResponse get() {
        return map(getOrCreate());
    }

    @Transactional
    public HomeContentResponse update(HomeContentRequest req) {
        HomeContent entity = getOrCreate();

        setIfPresent(req.getManifestoTitle(), entity::setManifestoTitle);
        setIfPresent(req.getManifestoBody(), entity::setManifestoBody);
        setIfPresent(req.getManifestoQuote(), entity::setManifestoQuote);
        setIfPresent(req.getManifestoCtaText(), entity::setManifestoCtaText);
        setIfPresent(req.getManifestoCtaLink(), entity::setManifestoCtaLink);
        setIfPresent(req.getManifestoImageUrl(), entity::setManifestoImageUrl);
        setIfPresent(req.getManifestoCaptionTitle(), entity::setManifestoCaptionTitle);
        setIfPresent(req.getManifestoCaptionText(), entity::setManifestoCaptionText);
        setIfPresent(req.getNewsletterTitle(), entity::setNewsletterTitle);
        setIfPresent(req.getNewsletterSubtitle(), entity::setNewsletterSubtitle);
        setIfPresent(req.getNewsletterPlaceholder(), entity::setNewsletterPlaceholder);
        setIfPresent(req.getNewsletterButtonText(), entity::setNewsletterButtonText);
        setIfPresent(req.getPromoBarText(), entity::setPromoBarText);
        setIfPresent(req.getHeroEyebrow(), entity::setHeroEyebrow);
        setIfPresent(req.getHeroSecondaryCtaText(), entity::setHeroSecondaryCtaText);
        setIfPresent(req.getHeroSecondaryCtaLink(), entity::setHeroSecondaryCtaLink);
        setIfPresent(req.getHeroNoteTitle(), entity::setHeroNoteTitle);
        setIfPresent(req.getHeroNoteSubtitle(), entity::setHeroNoteSubtitle);
        setIfPresent(req.getHeroBadgeTitle(), entity::setHeroBadgeTitle);
        setIfPresent(req.getHeroBadgeSubtitle(), entity::setHeroBadgeSubtitle);
        setIfPresent(req.getHeroPillTitle(), entity::setHeroPillTitle);
        setIfPresent(req.getHeroPillText(), entity::setHeroPillText);
        setIfPresent(req.getUniversesEyebrow(), entity::setUniversesEyebrow);
        setIfPresent(req.getUniversesTitle(), entity::setUniversesTitle);
        setIfPresent(req.getUniversesIntro(), entity::setUniversesIntro);
        setIfPresent(req.getProductsEyebrow(), entity::setProductsEyebrow);
        setIfPresent(req.getProductsTitle(), entity::setProductsTitle);
        setIfPresent(req.getLookEyebrow(), entity::setLookEyebrow);
        setIfPresent(req.getLookTitle(), entity::setLookTitle);
        setIfPresent(req.getLookImageUrl(), entity::setLookImageUrl);

        if (req.getBenefits() != null) {
            replaceBenefits(entity, req.getBenefits());
        }
        if (req.getReassurance() != null) {
            replaceReassurance(entity, req.getReassurance());
        }
        if (req.getFeaturedProductIds() != null) {
            replaceFeatured(entity, req.getFeaturedProductIds());
        }
        if (req.getLookHotspots() != null) {
            replaceHotspots(entity, req.getLookHotspots());
        }

        return map(repository.save(entity));
    }

    private void replaceBenefits(HomeContent entity, List<HomeBenefitRequest> items) {
        if (entity.getBenefits() == null) entity.setBenefits(new ArrayList<>());
        entity.getBenefits().clear();
        int i = 0;
        for (HomeBenefitRequest item : items) {
            String title = trim(item.getTitle());
            String text = trim(item.getText());
            if (title.isEmpty() && text.isEmpty()) continue;
            entity.getBenefits().add(HomeBenefit.builder()
                    .icon(blankToNull(item.getIcon()))
                    .title(blankToNull(title))
                    .text(blankToNull(text))
                    .caption(blankToNull(item.getCaption()))
                    .displayOrder(item.getDisplayOrder() != null ? item.getDisplayOrder() : i)
                    .homeContent(entity)
                    .build());
            i++;
        }
    }

    private void replaceReassurance(HomeContent entity, List<HomeReassuranceRequest> items) {
        if (entity.getReassurance() == null) entity.setReassurance(new ArrayList<>());
        entity.getReassurance().clear();
        int i = 0;
        for (HomeReassuranceRequest item : items) {
            String title = trim(item.getTitle());
            String text = trim(item.getText());
            if (title.isEmpty() && text.isEmpty()) continue;
            entity.getReassurance().add(HomeReassurance.builder()
                    .icon(blankToNull(item.getIcon()))
                    .title(blankToNull(title))
                    .text(blankToNull(text))
                    .displayOrder(item.getDisplayOrder() != null ? item.getDisplayOrder() : i)
                    .homeContent(entity)
                    .build());
            i++;
        }
    }

    private void replaceFeatured(HomeContent entity, List<Long> ids) {
        if (entity.getFeaturedProducts() == null) entity.setFeaturedProducts(new ArrayList<>());
        entity.getFeaturedProducts().clear();
        int i = 0;
        for (Long productId : ids) {
            if (productId == null || i >= MAX_FEATURED) continue;
            entity.getFeaturedProducts().add(HomeFeaturedProduct.builder()
                    .productId(productId)
                    .displayOrder(i)
                    .homeContent(entity)
                    .build());
            i++;
        }
    }

    private void replaceHotspots(HomeContent entity, List<HomeLookHotspotRequest> items) {
        if (entity.getLookHotspots() == null) entity.setLookHotspots(new ArrayList<>());
        entity.getLookHotspots().clear();
        int i = 0;
        for (HomeLookHotspotRequest item : items) {
            if (item.getProductId() == null) continue;
            double x = clampPercent(item.getXPercent());
            double y = clampPercent(item.getYPercent());
            entity.getLookHotspots().add(HomeLookHotspot.builder()
                    .productId(item.getProductId())
                    .xPercent(x)
                    .yPercent(y)
                    .displayOrder(item.getDisplayOrder() != null ? item.getDisplayOrder() : i)
                    .homeContent(entity)
                    .build());
            i++;
        }
    }

    private HomeContent getOrCreate() {
        return repository.findAll().stream().findFirst()
                .orElseGet(() -> repository.save(HomeContent.builder()
                        .benefits(new ArrayList<>())
                        .reassurance(new ArrayList<>())
                        .featuredProducts(new ArrayList<>())
                        .lookHotspots(new ArrayList<>())
                        .build()));
    }

    private HomeContentResponse map(HomeContent e) {
        List<Long> featuredIds = new ArrayList<>();
        if (e.getFeaturedProducts() != null) {
            e.getFeaturedProducts().forEach(fp -> featuredIds.add(fp.getProductId()));
        }
        Map<Long, ProductResponse> productMap = productService.getPublicProductMapByIds(collectProductIds(e, featuredIds));

        List<ProductResponse> featured = new ArrayList<>();
        for (Long id : featuredIds) {
            ProductResponse p = productMap.get(id);
            if (p != null) featured.add(p);
        }

        List<HomeLookHotspotResponse> hotspots = new ArrayList<>();
        if (e.getLookHotspots() != null) {
            for (HomeLookHotspot h : e.getLookHotspots()) {
                hotspots.add(HomeLookHotspotResponse.builder()
                        .id(h.getId())
                        .productId(h.getProductId())
                        .xPercent(h.getXPercent())
                        .yPercent(h.getYPercent())
                        .displayOrder(h.getDisplayOrder())
                        .product(productMap.get(h.getProductId()))
                        .build());
            }
        }

        List<HomeBenefitResponse> benefits = new ArrayList<>();
        if (e.getBenefits() != null) {
            for (HomeBenefit b : e.getBenefits()) {
                benefits.add(HomeBenefitResponse.builder()
                        .id(b.getId())
                        .icon(b.getIcon())
                        .title(b.getTitle())
                        .text(b.getText())
                        .caption(b.getCaption())
                        .displayOrder(b.getDisplayOrder())
                        .build());
            }
        }

        List<HomeReassuranceResponse> reassurance = new ArrayList<>();
        if (e.getReassurance() != null) {
            for (HomeReassurance r : e.getReassurance()) {
                reassurance.add(HomeReassuranceResponse.builder()
                        .id(r.getId())
                        .icon(r.getIcon())
                        .title(r.getTitle())
                        .text(r.getText())
                        .displayOrder(r.getDisplayOrder())
                        .build());
            }
        }

        return HomeContentResponse.builder()
                .id(e.getId())
                .manifestoTitle(e.getManifestoTitle())
                .manifestoBody(e.getManifestoBody())
                .manifestoQuote(e.getManifestoQuote())
                .manifestoCtaText(e.getManifestoCtaText())
                .manifestoCtaLink(e.getManifestoCtaLink())
                .manifestoImageUrl(e.getManifestoImageUrl())
                .manifestoCaptionTitle(e.getManifestoCaptionTitle())
                .manifestoCaptionText(e.getManifestoCaptionText())
                .newsletterTitle(e.getNewsletterTitle())
                .newsletterSubtitle(e.getNewsletterSubtitle())
                .newsletterPlaceholder(e.getNewsletterPlaceholder())
                .newsletterButtonText(e.getNewsletterButtonText())
                .promoBarText(e.getPromoBarText())
                .heroEyebrow(e.getHeroEyebrow())
                .heroSecondaryCtaText(e.getHeroSecondaryCtaText())
                .heroSecondaryCtaLink(e.getHeroSecondaryCtaLink())
                .heroNoteTitle(e.getHeroNoteTitle())
                .heroNoteSubtitle(e.getHeroNoteSubtitle())
                .heroBadgeTitle(e.getHeroBadgeTitle())
                .heroBadgeSubtitle(e.getHeroBadgeSubtitle())
                .heroPillTitle(e.getHeroPillTitle())
                .heroPillText(e.getHeroPillText())
                .universesEyebrow(e.getUniversesEyebrow())
                .universesTitle(e.getUniversesTitle())
                .universesIntro(e.getUniversesIntro())
                .productsEyebrow(e.getProductsEyebrow())
                .productsTitle(e.getProductsTitle())
                .lookEyebrow(e.getLookEyebrow())
                .lookTitle(e.getLookTitle())
                .lookImageUrl(e.getLookImageUrl())
                .benefits(benefits)
                .reassurance(reassurance)
                .featuredProducts(featured)
                .featuredProductIds(featuredIds)
                .lookHotspots(hotspots)
                .build();
    }

    private List<Long> collectProductIds(HomeContent e, List<Long> featuredIds) {
        List<Long> ids = new ArrayList<>(featuredIds);
        if (e.getLookHotspots() != null) {
            e.getLookHotspots().forEach(h -> ids.add(h.getProductId()));
        }
        return ids;
    }

    private static void setIfPresent(String value, java.util.function.Consumer<String> setter) {
        if (value != null) setter.accept(blankToNull(value));
    }

    private static double clampPercent(Double value) {
        if (value == null) return 50;
        return Math.max(0, Math.min(100, value));
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }

    private static String blankToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
