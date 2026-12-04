package com.general.surgerycenter.inventory.service;

import com.general.surgerycenter.inventory.entity.Inventory;
import com.general.surgerycenter.inventory.entity.TransactionType;
import com.general.surgerycenter.inventory.repository.InventoryRepository;
import com.general.surgerycenter.inventory.response_dto.InventoryResponseDTO;
import com.general.surgerycenter.inventory.specification.InventorySpecification;
import com.general.surgerycenter.item.entity.Item;
import com.general.surgerycenter.item.entity.ItemBatch;
import com.general.surgerycenter.item.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

@Slf4j
@Service
@RequiredArgsConstructor
public class InventoryServiceImpl implements InventoryService {

    private final InventoryRepository inventoryRepository;

    @Override
    @Transactional(readOnly = true)
    public Page<InventoryResponseDTO> searchTransactions(
            Integer batchId,
            TransactionType transactionType,
            LocalDate fromDate,
            LocalDate toDate,
            Integer itemId,
            Pageable pageable) {

        Specification<Inventory> spec = InventorySpecification.filterTransactions(
                batchId, transactionType, fromDate, toDate, itemId
        );

        return inventoryRepository.findAll(spec, pageable)
                .map(this::mapToDTO);
    }

    @Override
    @Transactional(readOnly = true)
    public InventoryResponseDTO getTransactionById(Integer transactionId) {
        Inventory inv = inventoryRepository.findById(transactionId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "حركة المخزون غير موجودة | Inventory transaction not found: " + transactionId));
        return mapToDTO(inv);
    }

    /**
     * ✅ Mapper آمن يتعامل مع Lazy Loading.
     * يتم الاستدعاء داخل Transaction read-only، فالـ Lazy relations متاحة.
     */
    private InventoryResponseDTO mapToDTO(Inventory inv) {
        ItemBatch batch = inv.getBatch();
        Item item = (batch != null) ? batch.getItem() : null;

        String createdByUsername = null;
        if (inv.getCreatedBy() != null) {
            try {
                createdByUsername = inv.getCreatedBy().getUsername();
            } catch (Exception e) {
                log.warn("فشل تحميل المستخدم للحركة [{}]: {}", inv.getTransactionId(), e.getMessage());
                createdByUsername = "غير معروف";
            }
        }

        return InventoryResponseDTO.builder()
                .transactionId(inv.getTransactionId())
                .quantity(inv.getQuantity())
                .unitCostSnapshot(inv.getUnitCostSnapshot())
                .transactionDate(inv.getTransactionDate())
                .transactionType(inv.getTransactionType())
                .referenceType(inv.getReferenceType())
                .referenceId(inv.getReferenceId())
                .notes(inv.getNotes())
                // Batch
                .batchId(batch != null ? batch.getBatchId() : null)
                .batchNumber(batch != null ? batch.getBatchNumber() : null)
                .expiryDate(batch != null ? batch.getExpiryDate() : null)
                // Item
                .itemId(item != null ? item.getItemId() : null)
                .itemName(item != null ? item.getItemName() : null)
                .itemCategoryName(item != null && item.getCategory() != null
                        ? item.getCategory().getCategoryName() : null)
                // User
                .createdByUsername(createdByUsername)
                .createdAt(inv.getCreatedAt())
                .build();
    }
}