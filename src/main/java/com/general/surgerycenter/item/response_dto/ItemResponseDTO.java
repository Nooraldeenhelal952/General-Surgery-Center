package com.general.surgerycenter.item.response_dto;

import com.general.surgerycenter.item.entity.ShelfLifeUnit;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ItemResponseDTO {

    private Integer itemId;
    private String itemName;

    private Integer categoryId;
    private Integer typeId;
    private Integer unitTypeId;

    private String categoryName;
    private String typeName;
    private String unitTypeName;

    private Integer shelfLifeValue;
    private ShelfLifeUnit shelfLifeUnit;
    private BigDecimal reorderLevel;

    // ✅ جديد: الرصيد الحالي
    private BigDecimal currentQuantity;

    private Boolean isActive;
    private String createdByUsername;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}