package com.ecommerce.dto.request;

import lombok.Data;

@Data
public class HomeReassuranceRequest {
    private String icon;
    private String title;
    private String text;
    private Integer displayOrder;
}
