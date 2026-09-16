package com.ecommerce.service;

import com.ecommerce.dto.request.AppearanceRequest;
import com.ecommerce.dto.response.AppearanceResponse;
import com.ecommerce.entity.AppearanceSettings;
import com.ecommerce.repository.AppearanceSettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AppearanceService {

    private final AppearanceSettingsRepository repository;

    // ── Get settings by scope ──────────────────────────────────────────
    @Transactional
    public AppearanceResponse getByScope(String scope) {
        AppearanceSettings entity = repository.findByScope(scope)
                .orElseGet(() -> createDefault(scope));
        if ("frontoffice".equals(scope) && healLeakedBoTheme(entity)) {
            entity = repository.save(entity);
        }
        return mapToResponse(entity);
    }

    // ── Update settings by scope ───────────────────────────────────────
    @Transactional
    public AppearanceResponse updateByScope(String scope, AppearanceRequest request) {
        AppearanceSettings entity = repository.findByScope(scope)
                .orElseGet(() -> createDefault(scope));

        // Couleurs
        if (request.getPrimaryColor() != null)
            entity.setPrimaryColor(request.getPrimaryColor());
        if (request.getSecondaryColor() != null)
            entity.setSecondaryColor(request.getSecondaryColor());
        if (request.getButtonColor() != null)
            entity.setButtonColor(request.getButtonColor());
        if (request.getButtonHoverColor() != null)
            entity.setButtonHoverColor(request.getButtonHoverColor());
        if (request.getButtonTextColor() != null)
            entity.setButtonTextColor(request.getButtonTextColor());
        if (request.getSidebarColor() != null)
            entity.setSidebarColor(request.getSidebarColor());
        if (request.getBadgeColor() != null)
            entity.setBadgeColor(request.getBadgeColor());

        // Typographie
        if (request.getFontPrimary() != null)
            entity.setFontPrimary(request.getFontPrimary());
        if (request.getFontSecondary() != null)
            entity.setFontSecondary(request.getFontSecondary());
        if (request.getFontSidebar() != null)
            entity.setFontSidebar(request.getFontSidebar());
        if (request.getFontButton() != null)
            entity.setFontButton(request.getFontButton());
        if (request.getFontBadge() != null)
            entity.setFontBadge(request.getFontBadge());

        // Logos
        if (request.getLogoMain() != null)
            entity.setLogoMain(request.getLogoMain());
        if (request.getLogoLight() != null)
            entity.setLogoLight(request.getLogoLight());
        if (request.getLogoNavbar() != null)
            entity.setLogoNavbar(request.getLogoNavbar());
        if (request.getFavicon() != null)
            entity.setFavicon(request.getFavicon());
        if (request.getLoader() != null)
            entity.setLoader(request.getLoader());

        // Réglages Menu
        if (request.getSidebarStyle() != null)
            entity.setSidebarStyle(request.getSidebarStyle());
        if (request.getShowIcons() != null)
            entity.setShowIcons(request.getShowIcons());
        if (request.getShowLogo() != null)
            entity.setShowLogo(request.getShowLogo());

        // Logo Scale
        if (request.getLogoScale() != null)
            entity.setLogoScale(request.getLogoScale());
        if (request.getLogoAlign() != null)
            entity.setLogoAlign(request.getLogoAlign());

        // Avancé
        if (request.getBorderRadius() != null)
            entity.setBorderRadius(request.getBorderRadius());
        if (request.getDarkMode() != null)
            entity.setDarkMode(request.getDarkMode());
        if (request.getAnimations() != null)
            entity.setAnimations(request.getAnimations());

        // Identité de la Marque (frontoffice)
        if (request.getBrandName() != null)
            entity.setBrandName(request.getBrandName());
        if (request.getDomain() != null)
            entity.setDomain(request.getDomain());
        if (request.getPhone() != null)
            entity.setPhone(request.getPhone());
        if (request.getEmail() != null)
            entity.setEmail(request.getEmail());
        if (request.getSlogan() != null)
            entity.setSlogan(request.getSlogan());

        // Réseaux Sociaux (frontoffice)
        if (request.getInstagram() != null)
            entity.setInstagram(request.getInstagram());
        if (request.getFacebook() != null)
            entity.setFacebook(request.getFacebook());
        if (request.getLinkedin() != null)
            entity.setLinkedin(request.getLinkedin());
        if (request.getWhatsapp() != null)
            entity.setWhatsapp(request.getWhatsapp());

        if ("frontoffice".equals(scope) && healLeakedBoTheme(entity)) {
            // logos must not stamp Back Office teal / Public Sans onto the shop
        }

        return mapToResponse(repository.save(entity));
    }

    // ── Reset to defaults ──────────────────────────────────────────────
    @Transactional
    public AppearanceResponse resetByScope(String scope) {
        repository.findByScope(scope).ifPresent(repository::delete);
        AppearanceSettings fresh = createDefault(scope);
        return mapToResponse(fresh);
    }

    // ── Helpers ────────────────────────────────────────────────────────
    private static boolean sameHex(String value, String expected) {
        return value != null && expected.equalsIgnoreCase(value.trim());
    }

    /**
     * Saving Front Office logos used to send the Back Office form defaults
     * (teal #004D40, Public Sans / Playfair). Restore the shop theme in that case.
     */
    private boolean healLeakedBoTheme(AppearanceSettings entity) {
        boolean leaked = sameHex(entity.getPrimaryColor(), "#004D40")
                || sameHex(entity.getButtonColor(), "#004D40");
        if (!leaked) return false;

        entity.setPrimaryColor("#5E1C08");
        entity.setSecondaryColor("#9E4228");
        entity.setButtonColor("#7C321C");
        entity.setButtonHoverColor("#5E1C08");
        entity.setButtonTextColor("#FFFFFF");
        entity.setBadgeColor("#9E4228");

        String primaryFont = entity.getFontPrimary();
        if (primaryFont == null || "Public Sans".equalsIgnoreCase(primaryFont)
                || "Playfair Display".equalsIgnoreCase(primaryFont)) {
            entity.setFontPrimary("EB Garamond");
        }
        String secondaryFont = entity.getFontSecondary();
        if (secondaryFont == null || "Public Sans".equalsIgnoreCase(secondaryFont)
                || "Montserrat".equalsIgnoreCase(secondaryFont)
                || "Poppins".equalsIgnoreCase(secondaryFont)) {
            entity.setFontSecondary("Manrope");
        }
        String buttonFont = entity.getFontButton();
        if (buttonFont == null || "Public Sans".equalsIgnoreCase(buttonFont)) {
            entity.setFontButton("Manrope");
        }
        String badgeFont = entity.getFontBadge();
        if (badgeFont == null || "Public Sans".equalsIgnoreCase(badgeFont)) {
            entity.setFontBadge("Manrope");
        }
        if (entity.getBorderRadius() == 12) {
            entity.setBorderRadius(4);
        }
        return true;
    }

    private AppearanceSettings createDefault(String scope) {
        boolean frontoffice = "frontoffice".equals(scope);
        AppearanceSettings settings = AppearanceSettings.builder()
                .scope(scope)
                .primaryColor(frontoffice ? "#5E1C08" : "#004D40")
                .secondaryColor(frontoffice ? "#9E4228" : "#EC5B13")
                .buttonColor(frontoffice ? "#7C321C" : "#004D40")
                .buttonHoverColor(frontoffice ? "#5E1C08" : null)
                .buttonTextColor(frontoffice ? "#FFFFFF" : null)
                .sidebarColor("#004D40")
                .badgeColor(frontoffice ? "#9E4228" : "#EC5B13")
                .fontPrimary(frontoffice ? "EB Garamond" : "Public Sans")
                .fontSecondary(frontoffice ? "Manrope" : "Poppins")
                .fontSidebar("Public Sans")
                .fontButton(frontoffice ? "Manrope" : "Public Sans")
                .fontBadge(frontoffice ? "Manrope" : "Public Sans")
                .sidebarStyle("Étendu")
                .showIcons(true)
                .showLogo(true)
                .logoScale(100)
                .logoAlign("left")
                .borderRadius(frontoffice ? 4 : 12)
                .darkMode(false)
                .animations(true)
                .build();
        return repository.save(settings);
    }

    private AppearanceResponse mapToResponse(AppearanceSettings e) {
        return AppearanceResponse.builder()
                .id(e.getId())
                .scope(e.getScope())
                .primaryColor(e.getPrimaryColor())
                .secondaryColor(e.getSecondaryColor())
                .buttonColor(e.getButtonColor())
                .buttonHoverColor(e.getButtonHoverColor())
                .buttonTextColor(e.getButtonTextColor())
                .sidebarColor(e.getSidebarColor())
                .badgeColor(e.getBadgeColor())
                .fontPrimary(e.getFontPrimary())
                .fontSecondary(e.getFontSecondary())
                .fontSidebar(e.getFontSidebar())
                .fontButton(e.getFontButton())
                .fontBadge(e.getFontBadge())
                .logoMain(e.getLogoMain())
                .logoLight(e.getLogoLight())
                .logoNavbar(e.getLogoNavbar())
                .favicon(e.getFavicon())
                .loader(e.getLoader())
                .sidebarStyle(e.getSidebarStyle())
                .showIcons(e.isShowIcons())
                .showLogo(e.isShowLogo())
                .logoScale(e.getLogoScale() != null ? e.getLogoScale() : 100)
                .logoAlign(e.getLogoAlign() != null ? e.getLogoAlign() : "left")
                .borderRadius(e.getBorderRadius())
                .darkMode(e.isDarkMode())
                .animations(e.isAnimations())
                .brandName(e.getBrandName())
                .domain(e.getDomain())
                .phone(e.getPhone())
                .email(e.getEmail())
                .slogan(e.getSlogan())
                .instagram(e.getInstagram())
                .facebook(e.getFacebook())
                .linkedin(e.getLinkedin())
                .whatsapp(e.getWhatsapp())
                .createdAt(e.getCreatedAt())
                .updatedAt(e.getUpdatedAt())
                .build();
    }
}
