package com.general.surgerycenter.item.request_dto;

import com.general.surgerycenter.item.entity.ShelfLifeUnit;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ItemRequestDTO {

    @NotBlank(message = "Item name is required")
    private String itemName;

    // ------------------- التغيير هنا -------------------
    @NotNull(message = "Category is required")
    private Integer categoryId; // بدلاً من String category

    private Integer typeId; // اختياري (بدلاً من String type)
    // -------------------------------------------------

    @NotNull(message = "Unit type is required")
    private Integer unitTypeId;

    @NotNull(message = "Shelf life value is required")
    @Positive(message = "Shelf life value must be greater than zero")
    private Integer shelfLifeValue;

    @NotNull(message = "Shelf life unit is required")
    private ShelfLifeUnit shelfLifeUnit;

    private BigDecimal reorderLevel;

}