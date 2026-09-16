package com.ecommerce.controller;

import com.ecommerce.dto.response.HomeContentResponse;
import com.ecommerce.service.HomeContentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/home-content")
@RequiredArgsConstructor
public class PublicHomeContentController {

    private final HomeContentService homeContentService;

    @GetMapping
    public ResponseEntity<HomeContentResponse> get() {
        return ResponseEntity.ok(homeContentService.get());
    }
}
