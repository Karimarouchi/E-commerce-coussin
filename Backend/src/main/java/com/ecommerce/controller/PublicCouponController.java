package com.ecommerce.controller;

import com.ecommerce.dto.response.CouponResponse;
import com.ecommerce.entity.User;
import com.ecommerce.repository.UserRepository;
import com.ecommerce.security.UserPrincipal;
import com.ecommerce.service.CouponService;
import com.ecommerce.service.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/public/coupons")
@RequiredArgsConstructor
public class PublicCouponController {

    private final CouponService couponService;
    private final UserRepository userRepository;
    private final RateLimiter rateLimiter;

    /**
     * Vérifie un code coupon pour le panier. Le client est celui du jeton (s'il est connecté) :
     * un paramètre userId n'est plus accepté, pour ne pas sonder les coupons d'un autre compte.
     */
    @GetMapping("/validate")
    public ResponseEntity<CouponResponse> validateCoupon(
            @RequestParam String code,
            @RequestParam(required = false) Double subtotal,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest request) {
        rateLimiter.check("coupon:" + request.getRemoteAddr(), 30, 60);
        return ResponseEntity.ok(couponService.validateCoupon(code, currentUser(principal), subtotal));
    }

    /**
     * Coupon automatique (ex. première commande) : renvoyé seulement au client connecté qui y a droit,
     * pour que le code ne soit pas distribué à n'importe qui.
     */
    @GetMapping("/auto-trigger")
    public ResponseEntity<CouponResponse> getAutoTriggerCoupon(
            @RequestParam String trigger,
            @AuthenticationPrincipal UserPrincipal principal) {
        User user = currentUser(principal);
        if (user == null) return ResponseEntity.notFound().build();
        return couponService.autoTriggerCouponFor(trigger, user)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    private User currentUser(UserPrincipal principal) {
        return principal == null ? null : userRepository.findByEmailIgnoreCase(principal.getUsername()).orElse(null);
    }
}
