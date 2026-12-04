package com.general.surgerycenter.item.response_dto;

import com.general.surgerycenter.item.entity.ShelfLifeUnit;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ItemSummaryDTO {
    private Integer itemId;
    private String itemName;
    private Integer categoryId;
    private String categoryName;
    private Integer typeId;
    private String typeName;
    private Integer unitTypeId;
    private String unitTypeName;
    private Integer shelfLifeValue;
    private ShelfLifeUnit shelfLifeUnit;
    private BigDecimal reorderLevel;
    private Boolean isActive;
    private BigDecimal currentQuantity;
}