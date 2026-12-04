package com.ecommerce.enums;

/** Façon dont un retour est remboursé. */
public enum RefundMethod {
    /** Sur le moyen de paiement d'origine — opération manuelle hors site. */
    MODE_ORIGINAL("Mode original"),
    /** Virement bancaire — opération manuelle hors site. */
    VIREMENT("Virement bancaire"),
    /** Crédité immédiatement sur l'avoir boutique du client. */
    AVOIR("Avoir boutique"),
    /** Une carte cadeau est générée au nom du client. */
    CARTE_CADEAU("Carte cadeau");

    private final String label;

    RefundMethod(String label) { this.label = label; }

    public String getLabel() { return label; }

    /** Accepte la clé (AVOIR) ou le libellé (« Avoir boutique »). */
    public static RefundMethod parse(String value) {
        if (value == null || value.isBlank()) return MODE_ORIGINAL;
        for (RefundMethod m : values()) {
            if (m.name().equalsIgnoreCase(value.trim()) || m.label.equalsIgnoreCase(value.trim())) return m;
        }
        throw new IllegalArgumentException("Mode de remboursement invalide : " + value);
    }
}
