package com.ecommerce.controller;

import com.ecommerce.service.PageContentService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/pages")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
@RequiredArgsConstructor
public class AdminPageContentController {

    private final PageContentService pageContentService;

    @GetMapping
    public ResponseEntity<ObjectNode> getAll() {
        return ResponseEntity.ok(pageContentService.getAll());
    }

    @PutMapping("/{pageKey}")
    public ResponseEntity<?> save(@PathVariable String pageKey, @RequestBody JsonNode data) {
        try {
            return ResponseEntity.ok(pageContentService.save(pageKey, data));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
