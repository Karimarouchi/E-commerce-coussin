package com.ecommerce.controller;

import com.ecommerce.dto.request.OrderRequest;
import com.ecommerce.dto.response.OrderResponse;
import com.ecommerce.dto.response.ShippingZoneResponse;
import com.ecommerce.dto.response.TvaConfigResponse;
import com.ecommerce.dto.response.GiftCardResponse;
import com.ecommerce.entity.GiftCard;
import com.ecommerce.security.UserPrincipal;
import com.ecommerce.service.OrderService;
import com.ecommerce.service.WalletService;
import com.ecommerce.service.TvaShippingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/public/checkout")
@RequiredArgsConstructor
public class PublicCheckoutController {

    private final TvaShippingService tvaShippingService;
    private final OrderService orderService;
    private final WalletService walletService;
    private final com.ecommerce.service.RateLimiter rateLimiter;

    @GetMapping("/shipping-zones")
    public ResponseEntity<List<ShippingZoneResponse>> getOpenShippingZones() {
        List<ShippingZoneResponse> all = tvaShippingService.getAllZones();
        List<ShippingZoneResponse> open = all.stream()
                .filter(z -> "Ouverte".equals(z.getStatut()))
                .toList();
        return ResponseEntity.ok(open);
    }

    @GetMapping("/tva-config")
    public ResponseEntity<TvaConfigResponse> getTvaConfig() {
        return ResponseEntity.ok(tvaShippingService.getConfig());
    }

    @PostMapping("/orders")
    public ResponseEntity<OrderResponse> placeOrder(@Valid @RequestBody OrderRequest request,
                                                    @AuthenticationPrincipal UserPrincipal principal) {
        String customerEmail = principal == null ? null : principal.getUsername();
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.createOrder(request, customerEmail));
    }

    /** Vérifie une carte cadeau avant de l'appliquer au panier : solde et validité uniquement. */
    @GetMapping("/gift-cards/{code}")
    public ResponseEntity<GiftCardResponse> checkGiftCard(@PathVariable String code,
                                                          jakarta.servlet.http.HttpServletRequest request) {
        rateLimiter.check("giftcard:" + request.getRemoteAddr(), 30, 60);
        GiftCard card = walletService.requireUsableGiftCard(code);
        return ResponseEntity.ok(GiftCardResponse.builder()
                .code(card.getCode())
                .balance(card.getBalance())
                .expiresAt(card.getExpiresAt())
                .status(card.getStatus().name())
                .build());
    }
}
