package com.general.surgerycenter.inventory.service;

import com.general.surgerycenter.inventory.response_dto.BatchBreakdownResponseDTO;
import com.general.surgerycenter.inventory.response_dto.MonthlyLossDTO;
import com.general.surgerycenter.inventory.response_dto.WriteOffMovementDTO;
import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface InventoryReportService {

    BigDecimal getCurrentCapitalValue(Integer itemId);
    BigDecimal getTotalProfit(LocalDate from, LocalDate to, Integer itemId);
    BigDecimal getTotalRevenue(LocalDate from, LocalDate to, Integer itemId);
    BigDecimal getTotalEquipmentProfit(LocalDate from, LocalDate to);
    BatchBreakdownResponseDTO getBatchBreakdown(Integer batchId);

    BigDecimal getCurrentExpiredStockValue();
    BigDecimal getWriteOffLoss(LocalDate from, LocalDate to);
    List<ItemBatchResponseDTO> getExpiredBatchesWithStock();

    List<MonthlyLossDTO> getWriteOffLossByMonth(LocalDate from, LocalDate to);
    Page<WriteOffMovementDTO> getWriteOffMovements(LocalDate from, LocalDate to, Pageable pageable);
    long getWriteOffCount(LocalDate from, LocalDate to);
}