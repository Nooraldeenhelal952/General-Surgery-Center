package com.general.surgerycenter.inventory.request_dto;

import lombok.*;

import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InventoryReportFilterRequestDTO {

    private Integer itemId;
    private LocalDate fromDate;
    private LocalDate toDate;
}