package com.ecommerce.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
public class HomeLookHotspotRequest {
    private Long productId;
    @JsonProperty("xPercent")
    private Double xPercent;
    @JsonProperty("yPercent")
    private Double yPercent;
    private Integer displayOrder;
}
