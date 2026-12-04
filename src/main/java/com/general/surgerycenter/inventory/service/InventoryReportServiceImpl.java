package com.general.surgerycenter.inventory.service;

import com.general.surgerycenter.inventory.repository.InventoryRepository;
import com.general.surgerycenter.item.exception.ResourceNotFoundException;
import com.general.surgerycenter.inventory.response_dto.BatchBreakdownResponseDTO;
import com.general.surgerycenter.inventory.response_dto.MonthlyLossDTO;
import com.general.surgerycenter.inventory.response_dto.WriteOffMovementDTO;
import com.general.surgerycenter.item.entity.DeductionStatus;
import com.general.surgerycenter.item.entity.ExportBatchDeduction;
import com.general.surgerycenter.item.entity.Item;
import com.general.surgerycenter.item.entity.ItemBatch;
import com.general.surgerycenter.item.repository.ExportBatchDeductionRepository;
import com.general.surgerycenter.item.repository.ExportInvoiceEquipmentRepository;
import com.general.surgerycenter.item.repository.ItemBatchRepository;
import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class InventoryReportServiceImpl implements InventoryReportService {

    private final ItemBatchRepository itemBatchRepository;
    private final ExportBatchDeductionRepository exportBatchDeductionRepository;
    private final ExportInvoiceEquipmentRepository exportInvoiceEquipmentRepository;
    private final InventoryRepository inventoryRepository;
    private final Clock clock;

    /* ═══════════ تقارير عامة ═══════════ */

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getCurrentCapitalValue(Integer itemId) {
        LocalDate today = LocalDate.now(clock);
        if (itemId != null) {
            BigDecimal val = itemBatchRepository.calculateCapitalValueForItem(itemId, today);
            return val != null ? val : BigDecimal.ZERO;
        } else {
            BigDecimal val = itemBatchRepository.calculateTotalCapitalValue(today);
            return val != null ? val : BigDecimal.ZERO;
        }
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getTotalProfit(LocalDate from, LocalDate to, Integer itemId) {
        BigDecimal profit = exportBatchDeductionRepository.sumProfitByCriteria(from, to, itemId);
        return profit != null ? profit : BigDecimal.ZERO;
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getTotalRevenue(LocalDate from, LocalDate to, Integer itemId) {
        BigDecimal revenue = exportBatchDeductionRepository.sumRevenueByCriteria(from, to, itemId);
        return revenue != null ? revenue : BigDecimal.ZERO;
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getTotalEquipmentProfit(LocalDate from, LocalDate to) {
        BigDecimal profit = exportInvoiceEquipmentRepository.sumEquipmentProfitByCriteria(from, to);
        return profit != null ? profit : BigDecimal.ZERO;
    }

    @Override
    @Transactional(readOnly = true)
    public BatchBreakdownResponseDTO getBatchBreakdown(Integer batchId) {
        ItemBatch batch = itemBatchRepository.findById(batchId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "الدفعة غير موجودة | Batch not found: " + batchId));

        BigDecimal quantity = batch.getQuantity() != null ? batch.getQuantity() : BigDecimal.ZERO;
        BigDecimal purchasePrice = batch.getPurchasePrice() != null ? batch.getPurchasePrice() : BigDecimal.ZERO;
        BigDecimal capitalTiedUp = quantity.multiply(purchasePrice);

        List<ExportBatchDeduction> batchDeductions =
                exportBatchDeductionRepository.findByBatchBatchId(batchId);

        BigDecimal cumulativeProfit = batchDeductions == null ? BigDecimal.ZERO :
                batchDeductions.stream()
                        .filter(d -> d.getStatus() == DeductionStatus.ACTIVE)
                        .map(ExportBatchDeduction::getProfit)
                        .filter(p -> p != null)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);

        return BatchBreakdownResponseDTO.builder()
                .batchId(batch.getBatchId())
                .batchNumber(batch.getBatchNumber())
                .itemId(batch.getItem() != null ? batch.getItem().getItemId() : null)
                .itemName(batch.getItem() != null ? batch.getItem().getItemName() : null)
                .currentQuantityRemaining(quantity)
                .purchasePrice(purchasePrice)
                .minSalePrice(batch.getMinSalePrice())
                .capitalTiedUp(capitalTiedUp)
                .totalProfitGenerated(cumulativeProfit)
                .status(batch.getStatus())
                .expiryDate(batch.getExpiryDate())
                .receivedDate(batch.getReceivedDate())
                .build();
    }

    /* ═══════════ الهالك ═══════════ */

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getCurrentExpiredStockValue() {
        // ✨ التعديل: تمرير today
        LocalDate today = LocalDate.now(clock);
        BigDecimal value = itemBatchRepository.calculateCurrentExpiredStockValue(today);
        return value != null ? value : BigDecimal.ZERO;
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getWriteOffLoss(LocalDate from, LocalDate to) {
        BigDecimal loss = inventoryRepository.sumWriteOffLossByCriteria(from, to);
        return loss != null ? loss : BigDecimal.ZERO;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ItemBatchResponseDTO> getExpiredBatchesWithStock() {
        // ✨ التعديل: تمرير today
        LocalDate today = LocalDate.now(clock);
        return itemBatchRepository.findExpiredBatchesWithStock(today)
                .stream()
                .map(this::mapBatchToDTO)
                .collect(Collectors.toList());
    }

    /* ═══════════ صفحة الهالك ═══════════ */

    @Override
    @Transactional(readOnly = true)
    public List<MonthlyLossDTO> getWriteOffLossByMonth(LocalDate from, LocalDate to) {
        return inventoryRepository.sumWriteOffStatsByMonth(from, to)
                .stream()
                .map(row -> MonthlyLossDTO.builder()
                        .yearMonth((String) row[0])
                        .totalLoss(row[1] != null ? new BigDecimal(row[1].toString()) : BigDecimal.ZERO)
                        .writeOffCount(row[2] != null ? ((Number) row[2]).longValue() : 0L)
                        .build())
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<WriteOffMovementDTO> getWriteOffMovements(LocalDate from, LocalDate to, Pageable pageable) {
        return inventoryRepository.findWriteOffMovements(from, to, pageable)
                .map(inv -> {
                    ItemBatch batch = inv.getBatch();
                    Item item = batch != null ? batch.getItem() : null;

                    BigDecimal qty = inv.getQuantity() != null ? inv.getQuantity() : BigDecimal.ZERO;
                    BigDecimal unitCost = inv.getUnitCostSnapshot() != null
                            ? inv.getUnitCostSnapshot() : BigDecimal.ZERO;
                    BigDecimal totalLoss = qty.multiply(unitCost);

                    String createdByUsername = null;
                    try {
                        createdByUsername = inv.getCreatedBy() != null
                                ? inv.getCreatedBy().getUsername() : null;
                    } catch (Exception e) {
                        createdByUsername = "غير معروف";
                    }

                    return WriteOffMovementDTO.builder()
                            .transactionId(inv.getTransactionId())
                            .batchId(batch != null ? batch.getBatchId() : null)
                            .batchNumber(batch != null ? batch.getBatchNumber() : null)
                            .itemId(item != null ? item.getItemId() : null)
                            .itemName(item != null ? item.getItemName() : null)
                            .itemCategory(item != null && item.getCategory() != null
                                    ? item.getCategory().getCategoryName() : null)
                            .quantity(qty)
                            .unitCostSnapshot(unitCost)
                            .totalLoss(totalLoss)
                            .transactionDate(inv.getTransactionDate())
                            .createdByUsername(createdByUsername)
                            .notes(inv.getNotes())
                            .build();
                });
    }

    @Override
    @Transactional(readOnly = true)
    public long getWriteOffCount(LocalDate from, LocalDate to) {
        return inventoryRepository.countWriteOffsByCriteria(from, to);
    }

    /* ═══════════ Mapper ═══════════ */

    private ItemBatchResponseDTO mapBatchToDTO(ItemBatch batch) {
        return ItemBatchResponseDTO.builder()
                .batchId(batch.getBatchId())
                .batchNumber(batch.getBatchNumber())
                .itemName(batch.getItem() != null ? batch.getItem().getItemName() : null)
                .expiryDate(batch.getExpiryDate())
                .receivedDate(batch.getReceivedDate())
                .purchasePrice(batch.getPurchasePrice())
                .minSalePrice(batch.getMinSalePrice())
                .quantity(batch.getQuantity())
                .quantityReceived(batch.getQuantityReceived())
                .status(batch.getStatus())
                .supplier(batch.getSupplier())
                .createdByUsername(batch.getCreatedBy() != null ? batch.getCreatedBy().getUsername() : null)
                .createdAt(batch.getCreatedAt())
                .build();
    }
}