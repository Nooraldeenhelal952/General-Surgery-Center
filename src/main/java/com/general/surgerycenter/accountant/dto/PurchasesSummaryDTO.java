package com.general.surgerycenter.accountant.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PurchasesSummaryDTO {

    /** إجمالي المشتريات في الفترة */
    private BigDecimal totalPurchases;

    /** عدد فواتير الشراء */
    private Long purchasesCount;
}