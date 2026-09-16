package com.ecommerce.dto.request;

import lombok.Data;

@Data
public class HomeLookHotspotRequest {
    private Long productId;
    private Double xPercent;
    private Double yPercent;
    private Integer displayOrder;
}
