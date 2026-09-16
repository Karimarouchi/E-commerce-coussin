package com.ecommerce.controller;

import com.ecommerce.dto.request.HomeContentRequest;
import com.ecommerce.dto.response.HomeContentResponse;
import com.ecommerce.service.HomeContentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/home-content")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
@RequiredArgsConstructor
public class AdminHomeContentController {

    private final HomeContentService homeContentService;

    @GetMapping
    public ResponseEntity<HomeContentResponse> get() {
        return ResponseEntity.ok(homeContentService.get());
    }

    @PutMapping
    public ResponseEntity<HomeContentResponse> update(@RequestBody HomeContentRequest request) {
        return ResponseEntity.ok(homeContentService.update(request));
    }
}
