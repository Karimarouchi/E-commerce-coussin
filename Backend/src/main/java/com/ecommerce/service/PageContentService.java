package com.ecommerce.service;

import com.ecommerce.entity.PageContent;
import com.ecommerce.repository.PageContentRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
@RequiredArgsConstructor
public class PageContentService {

    /** Pages personnalisables depuis Apparence → Pages. */
    public static final Set<String> PAGES = Set.of("accueil", "boutique", "produit", "panier", "connexion", "retours");

    /** Garde-fou : un document de page n'a pas à dépasser cette taille. */
    private static final int MAX_LENGTH = 200_000;

    private final PageContentRepository repository;
    private final ObjectMapper objectMapper;
    private final ReturnPolicyService returnPolicyService;

    /** Toutes les pages : { "boutique": {...}, "panier": {...}, ... } — seules celles déjà enregistrées. */
    @Transactional(readOnly = true)
    public ObjectNode getAll() {
        ObjectNode result = objectMapper.createObjectNode();
        for (PageContent page : repository.findAll()) {
            if (PAGES.contains(page.getPageKey())) {
                result.set(page.getPageKey(), parse(page.getData()));
            }
        }
        return result;
    }

    @Transactional
    public JsonNode save(String pageKey, JsonNode data) {
        String key = pageKey == null ? "" : pageKey.trim().toLowerCase();
        if (!PAGES.contains(key)) {
            throw new IllegalArgumentException("Page inconnue : " + pageKey);
        }
        if (data == null || !data.isObject()) {
            throw new IllegalArgumentException("Le contenu d'une page doit être un objet JSON");
        }
        String json;
        try {
            json = objectMapper.writeValueAsString(data);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Contenu illisible");
        }
        if (json.length() > MAX_LENGTH) {
            throw new IllegalArgumentException("Contenu trop volumineux");
        }
        PageContent page = repository.findById(key).orElseGet(() -> PageContent.builder().pageKey(key).build());
        page.setData(json);
        if ("retours".equals(key)) {
            JsonNode periode = data.path("periode");
            String raw = periode.isMissingNode() || periode.isNull() ? null : periode.asText().trim();
            if (raw != null && !raw.isEmpty() && !raw.matches("\\d{1,4}")) {
                throw new IllegalArgumentException("La période de retour doit être un nombre de jours (0 à 3650).");
            }
        }
        repository.save(page);
        if ("retours".equals(key)) returnPolicyService.invalidate();
        return data;
    }

    private JsonNode parse(String json) {
        try {
            JsonNode node = objectMapper.readTree(json == null ? "{}" : json);
            return node != null && node.isObject() ? node : objectMapper.createObjectNode();
        } catch (JsonProcessingException e) {
            return objectMapper.createObjectNode();
        }
    }
}
