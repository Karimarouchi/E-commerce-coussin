package com.ecommerce.controller;

import com.ecommerce.dto.response.ProductResponse;
import com.ecommerce.service.ProductService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/public/products")
@RequiredArgsConstructor
public class PublicProductController {

    private final ProductService productService;

    @GetMapping
    public ResponseEntity<List<ProductResponse>> getPublicProducts() {
        return ResponseEntity.ok(storefront(productService.getPublicProducts()));
    }

    @GetMapping("/category/{categoryId}")
    public ResponseEntity<List<ProductResponse>> getProductsByCategory(@PathVariable Long categoryId) {
        return ResponseEntity.ok(storefront(productService.getPublicProductsByCategory(categoryId)));
    }

    @GetMapping("/parent-category/{parentId}")
    public ResponseEntity<List<ProductResponse>> getProductsByParentCategory(@PathVariable Long parentId) {
        return ResponseEntity.ok(storefront(productService.getPublicProductsByParentCategory(parentId)));
    }

    @GetMapping("/collection/{collectionSlug}")
    public ResponseEntity<List<ProductResponse>> getProductsByCollection(@PathVariable String collectionSlug) {
        return ResponseEntity.ok(storefront(productService.getPublicProductsByCollectionSlug(collectionSlug)));
    }

    @GetMapping("/{slug}")
    public ResponseEntity<ProductResponse> getProductBySlug(@PathVariable String slug) {
        ProductResponse p = productService.getProductBySlug(slug);
        // Brouillons / produits masqués : invisibles côté boutique, même par leur slug
        if (!"actif".equalsIgnoreCase(p.getStatut()) || !p.isVisibleSite()) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(storefront(p));
    }

    @GetMapping("/nouveautes")
    public ResponseEntity<List<ProductResponse>> getNouveautes(
            @RequestParam(required = false) String gender) {
        return ResponseEntity.ok(storefront(productService.getPublicProductsNouveautes(gender)));
    }

    /** Le prix d'achat et la marge sont des données internes : jamais envoyées au navigateur. */
    private static ProductResponse storefront(ProductResponse p) {
        p.setCostPrice(0);
        p.setMarginPct(0);
        return p;
    }

    private static List<ProductResponse> storefront(List<ProductResponse> list) {
        list.forEach(PublicProductController::storefront);
        return list;
    }
}
