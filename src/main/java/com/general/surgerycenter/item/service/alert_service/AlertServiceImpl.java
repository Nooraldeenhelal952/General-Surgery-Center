package com.general.surgerycenter.item.service.alert_service;

import com.general.surgerycenter.item.entity.ItemBatch;
import com.general.surgerycenter.item.repository.ItemBatchRepository;
import com.general.surgerycenter.item.repository.ItemRepository;
import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import com.general.surgerycenter.item.response_dto.ItemResponseDTO;
import com.general.surgerycenter.item.response_dto.ItemSummaryDTO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AlertServiceImpl implements AlertService {

    private final ItemBatchRepository itemBatchRepository;
    private final ItemRepository itemRepository;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public List<ItemBatchResponseDTO> getExpiryAlerts(int leadTimeDays) {
        LocalDate today = LocalDate.now(clock);
        LocalDate expiryThreshold = today.plusDays(leadTimeDays);

        log.info("جلب تنبيهات الصلاحية من [{}] إلى [{}]", today, expiryThreshold);

        return itemBatchRepository.findExpiringBatches(today, expiryThreshold)
                .stream()
                .map(this::mapBatchToDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ItemResponseDTO> getLowStockAlerts() {
        LocalDate today = LocalDate.now(clock);
        log.info("جلب تنبيهات المخزون المنخفض لتاريخ: [{}]", today);

        return itemRepository.findLowStockWithQuantity(today)
                .stream()
                .map(this::mapSummaryToResponse)
                .collect(Collectors.toList());
    }

    private ItemResponseDTO mapSummaryToResponse(ItemSummaryDTO s) {
        return ItemResponseDTO.builder()
                .itemId(s.getItemId())
                .itemName(s.getItemName())
                .categoryId(s.getCategoryId())
                .categoryName(s.getCategoryName())
                .typeId(s.getTypeId())
                .typeName(s.getTypeName())
                .unitTypeId(s.getUnitTypeId())
                .unitTypeName(s.getUnitTypeName())
                .shelfLifeValue(s.getShelfLifeValue())
                .shelfLifeUnit(s.getShelfLifeUnit())
                .reorderLevel(s.getReorderLevel())
                .currentQuantity(s.getCurrentQuantity())
                .isActive(s.getIsActive())
                .build();
    }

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