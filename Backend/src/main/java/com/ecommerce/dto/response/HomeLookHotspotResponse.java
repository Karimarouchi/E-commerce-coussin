package com.ecommerce.dto.response;

import lombok.Builder;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
@Builder
public class HomeLookHotspotResponse {
    private Long id;
    private Long productId;
    @JsonProperty("xPercent")
    private double xPercent;
    @JsonProperty("yPercent")
    private double yPercent;
    private int displayOrder;
    private ProductResponse product;
}
