package com.ecommerce.controller;

import com.ecommerce.service.PageContentService;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/pages")
@RequiredArgsConstructor
public class PublicPageContentController {

    private final PageContentService pageContentService;

    /** GET /api/v1/public/pages → contenu de toutes les pages personnalisées. */
    @GetMapping
    public ResponseEntity<ObjectNode> getAll() {
        return ResponseEntity.ok(pageContentService.getAll());
    }
}
