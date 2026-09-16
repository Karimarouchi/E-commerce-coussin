package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class HomeReassuranceResponse {
    private Long id;
    private String icon;
    private String title;
    private String text;
    private int displayOrder;
}
