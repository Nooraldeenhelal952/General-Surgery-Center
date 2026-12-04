package com.general.surgerycenter.inventory.response_dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * ✨ DTO لحركة تخلص من دفعة منتهية (write-off)
 * يُستخدم في صفحة الهالك — تفاصيل كل حركة
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WriteOffMovementDTO {

    private Integer transactionId;

    // الدفعة
    private Integer batchId;
    private String batchNumber;

    // الصنف
    private Integer itemId;
    private String itemName;
    private String itemCategory;

    // تفاصيل الخسارة
    private BigDecimal quantity;
    private BigDecimal unitCostSnapshot;
    private BigDecimal totalLoss;

    // الحركة
    private LocalDate transactionDate;
    private String createdByUsername;
    private String notes;
}