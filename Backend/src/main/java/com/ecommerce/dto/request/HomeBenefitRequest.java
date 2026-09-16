package com.ecommerce.dto.request;

import lombok.Data;

@Data
public class HomeBenefitRequest {
    private String icon;
    private String title;
    private String text;
    private String caption;
    private Integer displayOrder;
}
