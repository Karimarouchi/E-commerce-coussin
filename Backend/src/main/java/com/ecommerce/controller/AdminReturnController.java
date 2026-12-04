package com.ecommerce.controller;

import com.ecommerce.dto.response.ReturnResponse;
import com.ecommerce.service.ReturnService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/returns")
@RequiredArgsConstructor
public class AdminReturnController {

    private final ReturnService returnService;

    @GetMapping
    public ResponseEntity<List<ReturnResponse>> getAll() {
        return ResponseEntity.ok(returnService.getAllReturns());
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ReturnResponse> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        Object amount = body.get("refundAmount");
        Double refundAmount = null;
        if (amount instanceof Number n) refundAmount = n.doubleValue();
        else if (amount instanceof String s && !s.isBlank()) {
            try {
                refundAmount = Double.parseDouble(s.replace(',', '.'));
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Montant de remboursement invalide");
            }
        }
        return ResponseEntity.ok(returnService.updateStatus(id,
                body.get("status") == null ? null : body.get("status").toString(),
                body.get("refundMethod") == null ? null : body.get("refundMethod").toString(),
                refundAmount));
    }
}
