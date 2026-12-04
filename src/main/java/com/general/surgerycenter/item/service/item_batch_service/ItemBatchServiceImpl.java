package com.general.surgerycenter.item.service.item_batch_service;

import java.time.format.DateTimeFormatter;
import java.util.*;

import com.general.surgerycenter.item.response_dto.BulkItemBatchFEFOResponseDTO;
import com.general.surgerycenter.inventory.entity.Inventory;
import com.general.surgerycenter.inventory.entity.InventoryReferenceType;
import com.general.surgerycenter.inventory.entity.TransactionType;
import com.general.surgerycenter.inventory.repository.InventoryRepository;
import com.general.surgerycenter.item.entity.BatchStatus;
import com.general.surgerycenter.item.entity.Item;
import com.general.surgerycenter.item.entity.ItemBatch;
import com.general.surgerycenter.item.exception.*;
import com.general.surgerycenter.item.repository.ItemBatchRepository;
import com.general.surgerycenter.item.repository.ItemRepository;
import com.general.surgerycenter.item.request_dto.ItemBatchRequestDTO;
import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import com.general.surgerycenter.item.specification.ItemBatchSpecification;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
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
public class ItemBatchServiceImpl implements ItemBatchService {

    private final ItemBatchRepository itemBatchRepository;
    private final ItemRepository itemRepository;
    private final InventoryRepository inventoryRepository;
    private final UserAccountRepository userAccountRepository;
    private final Clock clock;

    private String generateUniqueBatchNumber(LocalDate invoiceDate) {
        String characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        Random random = new Random();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("ddMMyy");
        String dateStr = invoiceDate.format(formatter);

        for (int attempt = 0; attempt < 100; attempt++) {
            StringBuilder sb = new StringBuilder(4);
            for (int i = 0; i < 4; i++) {
                sb.append(characters.charAt(random.nextInt(characters.length())));
            }
            String batchNumber = "NB-" + dateStr + "-" + sb;
            if (!itemBatchRepository.existsByBatchNumber(batchNumber)) {
                return batchNumber;
            }
        }

        StringBuilder sb = new StringBuilder(6);
        for (int i = 0; i < 6; i++) {
            sb.append(characters.charAt(random.nextInt(characters.length())));
        }
        return "NB-" + dateStr + "-" + sb;
    }

    @Override
    @Transactional
    public ItemBatchResponseDTO createBatchFromPurchase(ItemBatchRequestDTO dto, LocalDate invoiceDate) {

        if (dto.getItemId() == null) {
            throw new ItemRequiredException("الصنف مطلوب لإضافة الدفعة | Item is required");
        }

        Item item = itemRepository.findById(dto.getItemId())
                .orElseThrow(() -> new ItemNotFoundException("الصنف غير موجود: " + dto.getItemId()));

        if (dto.getPurchasePrice() == null || dto.getPurchasePrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ItemPriceMustBeLargerThanZEROException(
                    "سعر الشراء يجب أن يكون أكبر من الصفر | Purchase price must be greater than zero");
        }

        if (dto.getMinSalePrice() == null || dto.getMinSalePrice().compareTo(dto.getPurchasePrice()) < 0) {
            throw new PriceBelowMinSaleException(
                    "أقل سعر بيع لا يمكن أن يكون أقل من سعر الشراء | Min sale price cannot be less than purchase price");
        }

        if (dto.getQuantityReceived() == null || dto.getQuantityReceived().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "الكمية الموردة يجب أن تكون أكبر من الصفر | Quantity received must be greater than zero");
        }

        LocalDate targetInvoiceDate = (invoiceDate != null) ? invoiceDate : LocalDate.now(clock);

        String batchNumber = dto.getBatchNumber();
        if (batchNumber == null || batchNumber.trim().isEmpty()) {
            batchNumber = generateUniqueBatchNumber(targetInvoiceDate);
        } else {
            batchNumber = batchNumber.trim();
            if (itemBatchRepository.existsByBatchNumber(batchNumber)) {
                throw new BatchNumberAlreadyExistsException("رقم الدفعة موجود بالفعل: " + batchNumber);
            }
        }

        LocalDate calculatedExpiryDate = calculateExpiryDate(targetInvoiceDate, item);

        ItemBatch batch = ItemBatch.builder()
                .item(item)
                .batchNumber(batchNumber)
                .expiryDate(calculatedExpiryDate)
                .receivedDate(targetInvoiceDate)
                .purchasePrice(dto.getPurchasePrice())
                .minSalePrice(dto.getMinSalePrice())
                .quantityReceived(dto.getQuantityReceived())
                .quantity(dto.getQuantityReceived())
                .supplier(dto.getSupplier())
                .status(BatchStatus.ACTIVE)
                .build();

        try {
            ItemBatch savedBatch = itemBatchRepository.save(batch);
            return mapToResponseDTO(savedBatch);
        } catch (DataIntegrityViolationException e) {
            log.warn("فشل حفظ الدفعة بسبب تكرار رقمها: {}", batchNumber);
            throw new BatchNumberAlreadyExistsException(
                    "رقم الدفعة مستخدم بالفعل، الرجاء إعادة المحاولة | Batch number already exists, retry");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<ItemBatchResponseDTO> getAvailableBatchesFEFO(Integer itemId) {
        if (!itemRepository.existsById(itemId)) {
            throw new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId);
        }
        LocalDate today = LocalDate.now(clock);
        return itemBatchRepository.findAvailableBatchesFEFO(itemId, today)
                .stream()
                .map(this::mapToResponseDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ItemBatchResponseDTO> getAllBatchesForItem(Integer itemId) {
        if (!itemRepository.existsById(itemId)) {
            throw new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId);
        }
        return itemBatchRepository.findAllBatchesForItem(itemId)
                .stream()
                .map(this::mapToResponseDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ItemBatchResponseDTO deductQuantity(Integer batchId, BigDecimal quantityToDeduct) {
        if (quantityToDeduct == null || quantityToDeduct.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "كمية الخصم يجب أن تكون أكبر من الصفر | Deduct quantity must be greater than zero");
        }

        ItemBatch batch = itemBatchRepository.findByIdForUpdate(batchId)
                .orElseThrow(() -> new BatchNotFoundException("الدفعة غير موجودة | Batch not found: " + batchId));

        if (batch.getStatus() != BatchStatus.ACTIVE) {
            throw new BatchNotActiveException("لا يمكن الصرف من دفعة غير نشطة | Cannot deduct from an inactive batch");
        }

        if (batch.getQuantity().compareTo(quantityToDeduct) < 0) {
            throw new InsufficientBatchQuantityException(
                    "الكمية المطلوبة أكبر من المتاح بالدفعة | Requested quantity exceeds available batch balance");
        }

        BigDecimal newQuantity = batch.getQuantity().subtract(quantityToDeduct);
        batch.setQuantity(newQuantity);

        if (newQuantity.compareTo(BigDecimal.ZERO) == 0) {
            batch.setStatus(BatchStatus.DEPLETED);
        }

        return mapToResponseDTO(itemBatchRepository.save(batch));
    }

    @Override
    @Transactional
    public ItemBatchResponseDTO restoreQuantity(Integer batchId, BigDecimal quantityToRestore) {
        if (quantityToRestore == null || quantityToRestore.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "الكمية المسترجعة يجب أن تكون أكبر من الصفر | Restore quantity must be greater than zero");
        }

        ItemBatch batch = itemBatchRepository.findByIdForUpdate(batchId)
                .orElseThrow(() -> new BatchNotFoundException("الدفعة غير موجودة | Batch not found: " + batchId));

        if (batch.getStatus() == BatchStatus.WRITTEN_OFF) {
            throw new BatchNotActiveException(
                    "لا يمكن استرجاع كميات لدفعة تم التخلص منها | Cannot restore a written-off batch");
        }
        if (batch.getStatus() == BatchStatus.CANCELLED) {
            throw new BatchNotActiveException(
                    "لا يمكن استرجاع كميات لدفعة ملغاة (فاتورة الشراء الأصلية ملغاة) | Cannot restore a cancelled batch");
        }

        BigDecimal newQuantity = batch.getQuantity().add(quantityToRestore);

        if (newQuantity.compareTo(batch.getQuantityReceived()) > 0) {
            throw new BatchRestoreExceedsReceivedException(
                    "الكمية بعد الاسترجاع تتجاوز الكمية الأصلية الموردة | Restored quantity exceeds original received balance");
        }

        batch.setQuantity(newQuantity);

        LocalDate today = LocalDate.now(clock);

        boolean isExpired = batch.getExpiryDate() != null
                && batch.getExpiryDate().isBefore(today);

        if (isExpired) {
            batch.setStatus(BatchStatus.EXPIRED);
            log.warn("تم استرجاع كميات لدفعة منتهية الصلاحية [{}]، الحالة: EXPIRED",
                    batch.getBatchNumber());
        } else if (newQuantity.compareTo(BigDecimal.ZERO) > 0) {
            if (batch.getStatus() == BatchStatus.DEPLETED
                    || batch.getStatus() == BatchStatus.EXPIRED) {
                batch.setStatus(BatchStatus.ACTIVE);
                log.info("تم تغيير حالة الدفعة [{}] إلى ACTIVE", batch.getBatchNumber());
            }
        }

        return mapToResponseDTO(itemBatchRepository.save(batch));
    }

    /**
     * ✨ معدّل: bulk update بدل loop — أسرع وأسلم.
     */
    @Override
    @Transactional
    public int markExpiredBatches(LocalDate today) {
        int count = itemBatchRepository.markExpiredBatches(today);
        if (count > 0) {
            log.info("✅ تم تحديث [{}] دفعة منتهية إلى حالة EXPIRED (تاريخ: {})", count, today);
        } else {
            log.info("لا توجد دفعات منتهية الصلاحية حتى تاريخ: {}", today);
        }
        return count;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ItemBatchResponseDTO> getExpiringBatches(LocalDate today, LocalDate warningDate) {
        LocalDate start = (today != null) ? today : LocalDate.now(clock);
        return itemBatchRepository.findExpiringBatches(start, warningDate)
                .stream()
                .map(this::mapToResponseDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ItemBatchResponseDTO> searchBatches(String batchNumber, Integer itemId, BatchStatus status,
                                                    LocalDate expiryFrom, LocalDate expiryTo, Pageable pageable) {

        Specification<ItemBatch> spec = ItemBatchSpecification.filterBatches(
                batchNumber, itemId, status, expiryFrom, expiryTo
        );

        return itemBatchRepository.findAll(spec, pageable)
                .map(this::mapToResponseDTO);
    }

    /**
     * ✨ FIX حرج: اقبل الدفعات اللي تاريخها فات حتى لو حالتها لسه ACTIVE.
     *
     * المنطق القديم كان يشترط status == EXPIRED، لكن الدفعة 18 (تاريخها 2026-12-02)
     * حالتها لسه ACTIVE (لأن السكيچولر ما اشتغلش بعد)، فكان التخلص بيرمي exception.
     *
     * المنطق الجديد: يكفي إن expiryDate < today (أو status == EXPIRED كاحتياط).
     */
    @Override
    @Transactional
    public void writeOffExpiredBatch(Integer batchId, Integer currentUserId) {

        ItemBatch batch = itemBatchRepository.findByIdForUpdate(batchId)
                .orElseThrow(() -> new BatchNotFoundException("الدفعة غير موجودة: " + batchId));

        LocalDate today = LocalDate.now(clock);

        boolean hasExpiredDate = batch.getExpiryDate() != null
                && batch.getExpiryDate().isBefore(today);
        boolean isExpiredStatus = batch.getStatus() == BatchStatus.EXPIRED;

        if (!hasExpiredDate && !isExpiredStatus) {
            throw new IllegalStateException(
                    "لا يمكن التخلص من دفعة غير منتهية الصلاحية (الحالة: " + batch.getStatus() +
                            "، تاريخ الانتهاء: " + batch.getExpiryDate() + ")");
        }

        if (batch.getStatus() == BatchStatus.WRITTEN_OFF) {
            throw new IllegalStateException("الدفعة تم التخلص منها مسبقاً");
        }

        if (batch.getQuantity() == null || batch.getQuantity().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException("لا يوجد رصيد في الدفعة للتخلص منه");
        }

        UserAccount currentUser = userAccountRepository.findById(currentUserId)
                .orElseThrow(() -> new RuntimeException("المستخدم غير موجود: " + currentUserId));

        BigDecimal quantityToWriteOff = batch.getQuantity();
        BigDecimal lossValue = quantityToWriteOff.multiply(batch.getPurchasePrice());

        Inventory writeOffMovement = Inventory.builder()
                .batch(batch)
                .quantity(quantityToWriteOff)
                .unitCostSnapshot(batch.getPurchasePrice())
                .transactionDate(today)
                .transactionType(TransactionType.OUT)
                .referenceType(InventoryReferenceType.BATCH_EXPIRED)
                .referenceId(batch.getBatchId())
                .notes("التخلص من دفعة منتهية الصلاحية رقم: " + batch.getBatchNumber())
                .createdBy(currentUser)
                .build();
        inventoryRepository.save(writeOffMovement);

        batch.setQuantity(BigDecimal.ZERO);
        batch.setStatus(BatchStatus.WRITTEN_OFF);
        itemBatchRepository.save(batch);

        log.warn("تم التخلص من الدفعة [{}] للصنف [{}] — الكمية: [{}] — الخسارة: [{}] ج.م",
                batch.getBatchNumber(),
                batch.getItem().getItemName(),
                quantityToWriteOff,
                lossValue);
    }

    private ItemBatchResponseDTO mapToResponseDTO(ItemBatch batch) {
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

    private LocalDate calculateExpiryDate(LocalDate baseDate, Item item) {
        if (item.getShelfLifeValue() == null || item.getShelfLifeUnit() == null) {
            return baseDate;
        }

        return switch (item.getShelfLifeUnit()) {
            case DAYS -> baseDate.plusDays(item.getShelfLifeValue());
            case MONTHS -> baseDate.plusMonths(item.getShelfLifeValue());
            case YEARS -> baseDate.plusYears(item.getShelfLifeValue());
        };
    }

    @Override
    @Transactional(readOnly = true)
    public List<BulkItemBatchFEFOResponseDTO> getAvailableBatchesFEFOBulk(List<Integer> itemIds) {

        if (itemIds == null || itemIds.isEmpty()) {
            return java.util.Collections.emptyList();
        }

        LocalDate today = LocalDate.now(clock);

        List<ItemBatch> allBatches = itemBatchRepository.findAvailableBatchesFEFOForItems(itemIds, today);

        Map<Integer, List<ItemBatch>> batchesByItem = allBatches.stream()
                .collect(Collectors.groupingBy(b -> b.getItem().getItemId()));

        List<BulkItemBatchFEFOResponseDTO> result = new ArrayList<>(itemIds.size());

        for (Integer itemId : itemIds) {
            List<ItemBatch> itemBatches = batchesByItem.getOrDefault(itemId, java.util.Collections.emptyList());

            String itemName = itemBatches.isEmpty()
                    ? null
                    : itemBatches.get(0).getItem().getItemName();

            List<ItemBatchResponseDTO> batchDTOs = itemBatches.stream()
                    .map(this::mapToResponseDTO)
                    .collect(Collectors.toList());

            result.add(BulkItemBatchFEFOResponseDTO.builder()
                    .itemId(itemId)
                    .itemName(itemName)
                    .batches(batchDTOs)
                    .build());
        }

        log.info("Bulk FEFO: {} صنف مطلوب → {} صنف له دفعات متاحة",
                itemIds.size(),
                batchesByItem.size());

        return result;
    }
}