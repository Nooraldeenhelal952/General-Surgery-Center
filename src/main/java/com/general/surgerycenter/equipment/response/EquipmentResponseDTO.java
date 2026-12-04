package com.general.surgerycenter.equipment.response;
import com.general.surgerycenter.equipment.entity.EquipmentStatus;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EquipmentResponseDTO {

    private Integer equipmentId;
    private String equipmentName;
    private String equipmentType;
    private LocalDate purchaseDate;
    private String serialNumber;
    private EquipmentStatus status;
    private LocalDate warrantyExpiry;
    private BigDecimal pricePerMinute;
}