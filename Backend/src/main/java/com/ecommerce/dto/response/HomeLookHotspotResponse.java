package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class HomeLookHotspotResponse {
    private Long id;
    private Long productId;
    private double xPercent;
    private double yPercent;
    private int displayOrder;
    private ProductResponse product;
}
