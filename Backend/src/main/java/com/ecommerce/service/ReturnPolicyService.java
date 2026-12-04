package com.ecommerce.service;

import com.ecommerce.entity.Order;
import com.ecommerce.enums.OrderStatus;
import com.ecommerce.repository.PageContentRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

/**
 * Délai de retour défini dans le back-office (Retours → Politique de retour, champ « période »).
 * Appliqué par le serveur : passé ce délai après la livraison, aucune demande n'est acceptée.
 */
@Service
@RequiredArgsConstructor
public class ReturnPolicyService {

    public static final int DEFAULT_PERIOD_DAYS = 30;
    private static final int MAX_PERIOD_DAYS = 3650;
    private static final long CACHE_MILLIS = 30_000;

    private final PageContentRepository repository;
    private final ObjectMapper objectMapper;

    private volatile int cachedDays = -1;
    private volatile long cachedAt;

    /** Nombre de jours après la livraison pendant lesquels un retour est possible (0 = retours fermés). */
    public int periodDays() {
        long now = System.currentTimeMillis();
        if (cachedDays >= 0 && now - cachedAt < CACHE_MILLIS) return cachedDays;
        int days = DEFAULT_PERIOD_DAYS;
        try {
            var page = repository.findById("retours");
            if (page.isPresent() && page.get().getData() != null) {
                JsonNode periode = objectMapper.readTree(page.get().getData()).path("periode");
                if (periode.isNumber()) {
                    days = periode.asInt();
                } else if (periode.isTextual() && periode.asText().trim().matches("\\d{1,5}")) {
                    days = Integer.parseInt(periode.asText().trim());
                }
            }
        } catch (Exception ignored) {
            // contenu illisible : délai par défaut
        }
        days = Math.max(0, Math.min(MAX_PERIOD_DAYS, days));
        cachedDays = days;
        cachedAt = now;
        return days;
    }

    /** À appeler quand la politique est enregistrée. */
    public void invalidate() {
        cachedDays = -1;
    }

    /** Date de livraison connue (anciennes commandes : dernière mise à jour). */
    public static LocalDateTime deliveredAt(Order order) {
        if (order.getDeliveredAt() != null) return order.getDeliveredAt();
        return order.getUpdatedAt() != null ? order.getUpdatedAt() : order.getCreatedAt();
    }

    /** Fin du délai de retour (fin de journée), ou null si la commande n'est pas livrée. */
    public LocalDateTime deadlineFor(Order order) {
        if (order.getStatus() != OrderStatus.LIVREE) return null;
        LocalDateTime delivered = deliveredAt(order);
        if (delivered == null) return null;
        int days = periodDays();
        if (days == 0) return delivered;
        return delivered.toLocalDate().plusDays(days).atTime(23, 59, 59);
    }

    public boolean isOpen(Order order) {
        LocalDateTime deadline = deadlineFor(order);
        return deadline != null && periodDays() > 0 && !LocalDateTime.now().isAfter(deadline);
    }
}
