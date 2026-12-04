package com.ecommerce.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import lombok.Data;

import java.util.List;

@Data
public class OrderRequest {

    @NotBlank
    @Email
    private String email;

    @NotBlank
    private String firstName;

    @NotBlank
    private String lastName;

    private String phone;

    @NotBlank
    private String address;

    @NotBlank
    private String city;

    @NotBlank
    private String postalCode;

    private String gouvernorat;

    /** Indicatif seulement : la zone est déduite du gouvernorat côté serveur. */
    private String shippingZoneName;

    @NotBlank
    private String paymentMethod; // CARTE or ESPECES_LIVRAISON

    private String couponCode;

    /** Code de carte cadeau à utiliser (facultatif). */
    private String giftCardCode;

    /** Utiliser l'avoir boutique du client connecté. */
    private Boolean useStoreCredit;

    private Long userId; // optional — set when user is logged in

    @NotEmpty
    @Valid
    private List<OrderItemRequest> items;
}
