package com.general.surgerycenter.equipment.request;

import com.general.surgerycenter.equipment.entity.EquipmentStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EquipmentRequestDTO {

    @NotBlank(message = "اسم الجهاز مطلوب")
    private String equipmentName;

    private String equipmentType;

    private LocalDate purchaseDate;

    private String serialNumber;

    @NotNull(message = "حالة الجهاز مطلوبة")
    private EquipmentStatus status;

    private LocalDate warrantyExpiry;

    @PositiveOrZero(message = "سعر الدقيقة يجب أن يكون صفراً أو أكثر")
    private BigDecimal pricePerMinute;
}