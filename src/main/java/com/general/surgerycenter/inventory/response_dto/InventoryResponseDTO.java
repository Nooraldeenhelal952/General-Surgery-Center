package com.general.surgerycenter.inventory.response_dto;

import com.general.surgerycenter.inventory.entity.InventoryReferenceType;
import com.general.surgerycenter.inventory.entity.TransactionType;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InventoryResponseDTO {

    // ===== بيانات الحركة =====
    private Integer transactionId;
    private BigDecimal quantity;
    private BigDecimal unitCostSnapshot;   // تكلفة الوحدة وقت الحركة (snapshot)
    private LocalDate transactionDate;
    private TransactionType transactionType;

    // ===== المرجع =====
    private InventoryReferenceType referenceType;
    private Integer referenceId;
    private String notes;

    // ===== الدفعة =====
    private Integer batchId;
    private String batchNumber;
    private LocalDate expiryDate;

    // ===== الصنف =====
    private Integer itemId;
    private String itemName;
    private String itemCategoryName;

    // ===== المستخدم والوقت =====
    private String createdByUsername;
    private LocalDateTime createdAt;
}