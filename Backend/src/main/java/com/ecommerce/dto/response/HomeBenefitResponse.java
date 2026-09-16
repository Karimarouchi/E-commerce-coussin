package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class HomeBenefitResponse {
    private Long id;
    private String icon;
    private String title;
    private String text;
    private String caption;
    private int displayOrder;
}
