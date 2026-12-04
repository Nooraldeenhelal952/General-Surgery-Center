package com.general.surgerycenter.item.mapper;

import com.general.surgerycenter.item.entity.ItemBatch;
import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import org.springframework.stereotype.Component;

/**
 * ✨ FIX #32: mapper مشترك — بدل 3 نسخ مكررة في:
 *   - ItemBatchServiceImpl.mapToResponseDTO
 *   - AlertServiceImpl.mapBatchToDTO
 *   - InventoryReportServiceImpl.mapBatchToDTO
 */
@Component
public class ItemBatchMapper {

    public ItemBatchResponseDTO toDTO(ItemBatch batch) {
        if (batch == null) return null;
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