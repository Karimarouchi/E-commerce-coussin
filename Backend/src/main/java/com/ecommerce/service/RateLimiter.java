package com.ecommerce.service;

import jakarta.annotation.PostConstruct;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Limiteur de débit (fenêtre glissante) partagé par toutes les instances du back-end :
 * les tentatives sont comptées dans PostgreSQL, pas dans la mémoire d'un seul serveur.
 * Sert à la connexion et à la vérification des coupons et cartes cadeau.
 * Les clés sont hachées (SHA-256) : aucune adresse e-mail ni IP n'est stockée en clair.
 */
@Component
public class RateLimiter {

    private static final long RETENTION_SECONDS = 24 * 3600;

    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final AtomicInteger calls = new AtomicInteger();

    public RateLimiter(JdbcTemplate jdbc, PlatformTransactionManager transactionManager) {
        this.jdbc = jdbc;
        this.tx = new TransactionTemplate(transactionManager);
        // Transaction indépendante : une tentative refusée reste comptée même si l'appelant échoue
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @PostConstruct
    void createTable() {
        jdbc.execute("CREATE TABLE IF NOT EXISTS rate_limit_hits ("
                + "id BIGSERIAL PRIMARY KEY, bucket CHAR(64) NOT NULL, hit_at TIMESTAMPTZ NOT NULL DEFAULT now())");
        jdbc.execute("CREATE INDEX IF NOT EXISTS idx_rate_limit_hits_bucket ON rate_limit_hits (bucket, hit_at)");
    }

    /** Enregistre une tentative ; refuse au-delà de {@code max} dans les {@code windowSeconds} dernières secondes. */
    public void check(String key, int max, long windowSeconds) {
        if (!tryAcquire(key, max, windowSeconds)) {
            throw new TooManyRequestsException("Trop de tentatives. Réessayez dans quelques minutes.");
        }
    }

    public boolean tryAcquire(String key, int max, long windowSeconds) {
        String bucket = hash(key);
        Boolean allowed = tx.execute(status -> {
            // Sérialise les tentatives d'une même clé, quelle que soit l'instance
            jdbc.queryForObject("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))::text", String.class, bucket);
            Integer n = jdbc.queryForObject(
                    "SELECT count(*) FROM rate_limit_hits WHERE bucket = ? AND hit_at > now() - make_interval(secs => ?)",
                    Integer.class, bucket, (double) windowSeconds);
            if (n != null && n >= max) return false;
            jdbc.update("INSERT INTO rate_limit_hits (bucket) VALUES (?)", bucket);
            return true;
        });
        if (calls.incrementAndGet() % 200 == 0) purgeOld();
        return Boolean.TRUE.equals(allowed);
    }

    /** Nombre de tentatives encore comptées pour cette clé. */
    public int count(String key, long windowSeconds) {
        Integer n = jdbc.queryForObject(
                "SELECT count(*) FROM rate_limit_hits WHERE bucket = ? AND hit_at > now() - make_interval(secs => ?)",
                Integer.class, hash(key), (double) windowSeconds);
        return n == null ? 0 : n;
    }

    public void reset(String key) {
        jdbc.update("DELETE FROM rate_limit_hits WHERE bucket = ?", hash(key));
    }

    private void purgeOld() {
        try {
            jdbc.update("DELETE FROM rate_limit_hits WHERE hit_at < now() - make_interval(secs => ?)",
                    (double) RETENTION_SECONDS);
        } catch (Exception ignored) {
            // le ménage sera refait au prochain passage
        }
    }

    private static String hash(String key) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public static class TooManyRequestsException extends RuntimeException {
        public TooManyRequestsException(String message) {
            super(message);
        }
    }
}
