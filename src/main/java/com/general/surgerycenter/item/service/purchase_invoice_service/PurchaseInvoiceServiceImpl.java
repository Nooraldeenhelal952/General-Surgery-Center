package com.general.surgerycenter.item.service.purchase_invoice_service;

import com.general.surgerycenter.inventory.entity.Inventory;
import com.general.surgerycenter.inventory.entity.InventoryReferenceType;
import com.general.surgerycenter.inventory.entity.TransactionType;
import com.general.surgerycenter.inventory.repository.InventoryRepository;
import com.general.surgerycenter.item.entity.*;
import com.general.surgerycenter.item.exception.*;
import com.general.surgerycenter.item.repository.ExportBatchDeductionRepository;
import com.general.surgerycenter.item.repository.ItemBatchRepository;
import com.general.surgerycenter.item.repository.ItemRepository;
import com.general.surgerycenter.item.repository.PurchaseInvoiceItemRepository;
import com.general.surgerycenter.item.repository.PurchaseInvoiceRepository;
import com.general.surgerycenter.item.request_dto.ItemBatchRequestDTO;
import com.general.surgerycenter.item.request_dto.PurchaseInvoiceItemRequestDTO;
import com.general.surgerycenter.item.request_dto.PurchaseInvoiceRequestDTO;
import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceItemResponseDTO;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceResponseDTO;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceSummaryDTO;
import com.general.surgerycenter.item.service.item_batch_service.ItemBatchService;
import com.general.surgerycenter.item.service.item_service.ItemService;
import com.general.surgerycenter.item.specification.PurchaseInvoiceSpecification;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.exception.UserNotFoundException;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.hibernate.Hibernate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class PurchaseInvoiceServiceImpl implements PurchaseInvoiceService {

    private final PurchaseInvoiceRepository purchaseInvoiceRepository;
    private final PurchaseInvoiceItemRepository purchaseInvoiceItemRepository;
    private final ItemRepository itemRepository;
    private final ItemBatchRepository itemBatchRepository;
    private final InventoryRepository inventoryRepository;
    private final UserAccountRepository accountRepository;
    private final ItemBatchService itemBatchService;
    private final ItemService itemService;
    private final ExportBatchDeductionRepository exportBatchDeductionRepository;
    private final Clock clock;

    /* ✅ EntityManager لإدارة الـ persistence context في العمليات التدميرية */
    @PersistenceContext
    private EntityManager entityManager;

    // ============================================================
    // 1. إنشاء فاتورة شراء
    // ============================================================
    @Override
    @Transactional
    public PurchaseInvoiceResponseDTO createInvoiceWithItems(PurchaseInvoiceRequestDTO dto, Integer currentUserId) {
        UserAccount creator = accountRepository.findById(currentUserId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود | User not found: " + currentUserId));

        PurchaseInvoice invoice = PurchaseInvoice.builder()
                .supplier(dto.getSupplier())
                .supplierInvoiceNumber(dto.getSupplierInvoiceNumber())
                .purchaseDate(dto.getPurchaseDate() != null ? dto.getPurchaseDate() : LocalDate.now(clock))
                .createdBy(creator)
                .deleted(false)
                .totalAmount(BigDecimal.ZERO)
                .items(new ArrayList<>())
                .build();
        PurchaseInvoice savedInvoice = purchaseInvoiceRepository.save(invoice);
        Integer purchaseId = savedInvoice.getPurchaseId();

        BigDecimal calculatedTotal = BigDecimal.ZERO;

        for (PurchaseInvoiceItemRequestDTO itemDto : dto.getItems()) {
            Item item = itemRepository.findById(itemDto.getItemId())
                    .orElseThrow(() -> new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemDto.getItemId()));

            BigDecimal subtotal = itemDto.getUnitPurchasePrice().multiply(itemDto.getQuantity());
            calculatedTotal = calculatedTotal.add(subtotal);

            ItemBatchRequestDTO batchReq = ItemBatchRequestDTO.builder()
                    .itemId(item.getItemId())
                    .batchNumber(itemDto.getBatchNumber())
                    .purchasePrice(itemDto.getUnitPurchasePrice())
                    .minSalePrice(itemDto.getMinSalePrice())
                    .quantityReceived(itemDto.getQuantity())
                    .supplier(dto.getSupplier())
                    .build();

            ItemBatchResponseDTO batchRes = itemBatchService.createBatchFromPurchase(
                    batchReq, savedInvoice.getPurchaseDate());

            ItemBatch batchRef = itemBatchRepository.getReferenceById(batchRes.getBatchId());

            /* ✅ ضبط createdBy على الدفعة (كان NULL سابقاً) */
            batchRef.setCreatedBy(creator);

            Inventory inMovement = Inventory.builder()
                    .batch(batchRef)
                    .quantity(itemDto.getQuantity())
                    .unitCostSnapshot(itemDto.getUnitPurchasePrice())
                    .transactionDate(savedInvoice.getPurchaseDate())
                    .transactionType(TransactionType.IN)
                    .referenceType(InventoryReferenceType.PURCHASE_INVOICE)
                    .referenceId(purchaseId)
                    .createdBy(creator)
                    .build();
            inventoryRepository.save(inMovement);

            PurchaseInvoiceItem invoiceItem = PurchaseInvoiceItem.builder()
                    .purchaseInvoice(savedInvoice)
                    .item(item)
                    .batch(batchRef)
                    .batchNumber(batchRes.getBatchNumber())
                    .expiryDate(batchRes.getExpiryDate())
                    .quantity(itemDto.getQuantity())
                    .unitPurchasePrice(itemDto.getUnitPurchasePrice())
                    .minSalePrice(itemDto.getMinSalePrice())
                    .subtotal(subtotal)
                    .build();

            savedInvoice.getItems().add(invoiceItem);
        }

        savedInvoice.setTotalAmount(calculatedTotal);
        PurchaseInvoice finalSaved = purchaseInvoiceRepository.save(savedInvoice);

        log.info("تم إنشاء فاتورة شراء جديدة برقم ID: [{}] وإجمالي مبلغ: [{}]",
                finalSaved.getPurchaseId(), finalSaved.getTotalAmount());
        return mapToResponseDTO(finalSaved);
    }

    // ============================================================
    // 2. تعديل فاتورة شراء
    // ✨ FIX #19: flush/clear قبل findByIdWithItems لمنع StaleStateException
    // ============================================================
    @Override
    @Transactional
    public PurchaseInvoiceResponseDTO updateInvoice(Integer purchaseId,
                                                    PurchaseInvoiceRequestDTO dto,
                                                    Integer currentUserId) {

        PurchaseInvoice invoice = purchaseInvoiceRepository.findByIdWithItemsForUpdate(purchaseId)
                .orElseThrow(() -> new PurchaseInvoiceNotFoundException(
                        "فاتورة الشراء غير موجودة | Invoice not found: " + purchaseId));

        if (Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new InvoiceAlreadyCancelledException("لا يمكن تعديل فاتورة ملغاة");
        }

        List<ItemBatch> oldBatches = new ArrayList<>();
        List<Integer> batchIds = new ArrayList<>();

        for (PurchaseInvoiceItem item : invoice.getItems()) {
            if (item.getBatch() != null) {
                oldBatches.add(item.getBatch());
                batchIds.add(item.getBatch().getBatchId());
            }
        }

        if (!batchIds.isEmpty()) {
            Set<Integer> activeBatchIds = new HashSet<>(
                    exportBatchDeductionRepository.findBatchIdsWithDeductionsByStatus(
                            batchIds, DeductionStatus.ACTIVE)
            );
            for (ItemBatch batch : oldBatches) {
                if (activeBatchIds.contains(batch.getBatchId())) {
                    throw new InvoiceHasActiveDeductionsException(String.format(
                            "لا يمكن تعديل الفاتورة — الدفعة [%s] مستخدمة في فاتورة صرف نشطة. " +
                                    "قم بإلغاء فاتورة الصرف أولاً، ثم أعد المحاولة.",
                            batch.getBatchNumber()));
                }
            }

            exportBatchDeductionRepository.deleteByBatchIdInAndStatus(
                    batchIds, DeductionStatus.REVERSED);
        }

        if (!oldBatches.isEmpty()) {
            inventoryRepository.deleteByBatchIds(batchIds);
        }

        purchaseInvoiceItemRepository.deleteByPurchaseInvoicePurchaseId(purchaseId);

        if (!batchIds.isEmpty()) {
            itemBatchRepository.flush();
            itemBatchRepository.deleteAllByIdInBatch(batchIds);
        }

        // ✨ FIX #19: flush + clear — يمنع StaleStateException ويطرد الكيانات القديمة
        // (مهم بعد الـ bulk delete للسطور السابقة، عشان findByIdWithItems يجيب كيانات جديدة)
        entityManager.flush();
        entityManager.clear();

        PurchaseInvoice fresh = purchaseInvoiceRepository.findByIdWithItems(purchaseId)
                .orElseThrow(() -> new PurchaseInvoiceNotFoundException(
                        "فاتورة الشراء غير موجودة | Invoice not found: " + purchaseId));

        UserAccount updater = accountRepository.findById(currentUserId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود: " + currentUserId));

        fresh.setSupplier(dto.getSupplier());
        fresh.setSupplierInvoiceNumber(dto.getSupplierInvoiceNumber());
        fresh.setPurchaseDate(dto.getPurchaseDate() != null
                ? dto.getPurchaseDate() : fresh.getPurchaseDate());
        fresh.getItems().clear();

        BigDecimal newTotal = BigDecimal.ZERO;

        for (PurchaseInvoiceItemRequestDTO itemDto : dto.getItems()) {
            Item item = itemRepository.findById(itemDto.getItemId())
                    .orElseThrow(() -> new ItemNotFoundException(
                            "الصنف غير موجود | Item not found: " + itemDto.getItemId()));

            BigDecimal subtotal = itemDto.getUnitPurchasePrice().multiply(itemDto.getQuantity());
            newTotal = newTotal.add(subtotal);

            ItemBatchRequestDTO batchReq = ItemBatchRequestDTO.builder()
                    .itemId(item.getItemId())
                    .batchNumber(itemDto.getBatchNumber())
                    .purchasePrice(itemDto.getUnitPurchasePrice())
                    .minSalePrice(itemDto.getMinSalePrice())
                    .quantityReceived(itemDto.getQuantity())
                    .supplier(dto.getSupplier())
                    .build();

            ItemBatchResponseDTO batchRes = itemBatchService.createBatchFromPurchase(
                    batchReq, fresh.getPurchaseDate());

            ItemBatch batchRef = itemBatchRepository.getReferenceById(batchRes.getBatchId());

            /* ✅ ضبط createdBy على الدفعة */
            batchRef.setCreatedBy(updater);

            Inventory inMovement = Inventory.builder()
                    .batch(batchRef)
                    .quantity(itemDto.getQuantity())
                    .unitCostSnapshot(itemDto.getUnitPurchasePrice())
                    .transactionDate(fresh.getPurchaseDate())
                    .transactionType(TransactionType.IN)
                    .referenceType(InventoryReferenceType.PURCHASE_INVOICE)
                    .referenceId(purchaseId)
                    .createdBy(updater)
                    .build();
            inventoryRepository.save(inMovement);

            PurchaseInvoiceItem newItem = PurchaseInvoiceItem.builder()
                    .purchaseInvoice(fresh)
                    .item(item)
                    .batch(batchRef)
                    .batchNumber(batchRes.getBatchNumber())
                    .expiryDate(batchRes.getExpiryDate())
                    .quantity(itemDto.getQuantity())
                    .unitPurchasePrice(itemDto.getUnitPurchasePrice())
                    .minSalePrice(itemDto.getMinSalePrice())
                    .subtotal(subtotal)
                    .build();

            fresh.getItems().add(newItem);
        }

        fresh.setTotalAmount(newTotal);
        PurchaseInvoice saved = purchaseInvoiceRepository.save(fresh);

        log.warn("تم تعديل فاتورة الشراء رقم [{}] بواسطة المستخدم [{}] — الإجمالي الجديد: [{}]",
                purchaseId, currentUserId, saved.getTotalAmount());
        return mapToResponseDTO(saved);
    }

    // ============================================================
    // 3. إلغاء الفاتورة (Soft delete)
    // ============================================================
    @Override
    @Transactional
    public void cancelInvoice(Integer purchaseId) {
        PurchaseInvoice invoice = purchaseInvoiceRepository.findByIdWithItemsForUpdate(purchaseId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "فاتورة الشراء غير موجودة | Invoice not found: " + purchaseId));

        if (Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new InvoiceAlreadyCancelledException("الفاتورة ملغاة بالفعل");
        }

        for (PurchaseInvoiceItem item : invoice.getItems()) {
            ItemBatch batch = item.getBatch();
            if (batch != null) {
                boolean hasActiveDeductions = exportBatchDeductionRepository
                        .existsByBatchAndStatus(batch, DeductionStatus.ACTIVE);
                if (hasActiveDeductions) {
                    throw new InvoiceHasActiveDeductionsException(
                            String.format("لا يمكن إلغاء الفاتورة لأن الدفعة رقم [%s] مستخدمة في صرفيات سابقة. " +
                                            "قم بإلغاء فواتير الصرف أولاً.",
                                    batch.getBatchNumber()));
                }
            }
        }

        LocalDate today = LocalDate.now(clock);

        for (PurchaseInvoiceItem item : invoice.getItems()) {
            ItemBatch batch = item.getBatch();
            if (batch != null && batch.getStatus() != BatchStatus.CANCELLED) {
                BigDecimal currentQty = batch.getQuantity();

                if (currentQty != null && currentQty.compareTo(BigDecimal.ZERO) > 0) {
                    Inventory outMovement = Inventory.builder()
                            .batch(batch)
                            .quantity(currentQty)
                            .unitCostSnapshot(batch.getPurchasePrice())
                            .transactionDate(today)
                            .transactionType(TransactionType.OUT)
                            .referenceType(InventoryReferenceType.PURCHASE_INVOICE_CANCEL)
                            .referenceId(purchaseId)
                            .createdBy(invoice.getCreatedBy())
                            .notes("إلغاء فاتورة شراء رقم: " + purchaseId)
                            .build();
                    inventoryRepository.save(outMovement);
                }

                batch.setQuantity(BigDecimal.ZERO);
                batch.setStatus(BatchStatus.CANCELLED);
                itemBatchRepository.save(batch);
            }
        }

        invoice.setDeleted(true);
        purchaseInvoiceRepository.save(invoice);

        log.warn("تم إلغاء فاتورة الشراء رقم [{}] وعكس جميع كمياتها من المخزون", purchaseId);
    }

    // ============================================================
    // 4. استعادة الفاتورة
    // ============================================================
    @Override
    @Transactional
    public void restoreInvoice(Integer purchaseId) {
        PurchaseInvoice invoice = purchaseInvoiceRepository.findByIdWithItemsForUpdate(purchaseId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "فاتورة الشراء غير موجودة | Invoice not found: " + purchaseId));

        if (!Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new InvoiceNotCancelledException("الفاتورة ليست ملغاة، لا حاجة للاستعادة");
        }

        LocalDate today = LocalDate.now(clock);

        for (PurchaseInvoiceItem item : invoice.getItems()) {
            ItemBatch batch = item.getBatch();
            if (batch != null && batch.getStatus() == BatchStatus.CANCELLED) {
                batch.setQuantity(batch.getQuantityReceived());

                if (batch.getExpiryDate() != null && batch.getExpiryDate().isBefore(today)) {
                    batch.setStatus(BatchStatus.EXPIRED);
                } else {
                    batch.setStatus(BatchStatus.ACTIVE);
                }

                itemBatchRepository.save(batch);

                Inventory inMovement = Inventory.builder()
                        .batch(batch)
                        .quantity(batch.getQuantityReceived())
                        .unitCostSnapshot(batch.getPurchasePrice())
                        .transactionDate(today)
                        .transactionType(TransactionType.IN)
                        .referenceType(InventoryReferenceType.PURCHASE_INVOICE_RESTORE)
                        .referenceId(purchaseId)
                        .createdBy(invoice.getCreatedBy())
                        .notes("استعادة فاتورة شراء رقم: " + purchaseId)
                        .build();
                inventoryRepository.save(inMovement);
            }
        }

        invoice.setDeleted(false);
        purchaseInvoiceRepository.save(invoice);

        log.info("تم استعادة فاتورة الشراء رقم [{}] مع إعادة كمياتها للمخزون", purchaseId);
    }

    // ============================================================
    // 5. قراءة
    // ============================================================
    @Override
    @Transactional(readOnly = true)
    public PurchaseInvoiceResponseDTO getInvoiceById(Integer purchaseId) {
        PurchaseInvoice invoice = purchaseInvoiceRepository.findByIdWithItems(purchaseId)
                .orElseThrow(() -> new PurchaseInvoiceNotFoundException(
                        "فاتورة الشراء غير موجودة | Invoice not found: " + purchaseId));
        return mapToResponseDTO(invoice);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PurchaseInvoiceResponseDTO> searchInvoices(String supplier, String supplierInvoiceNumber,
                                                           LocalDate dateFrom, LocalDate dateTo,
                                                           BigDecimal minTotal, BigDecimal maxTotal,
                                                           Integer itemId, Boolean deleted,
                                                           String createdBy,
                                                           Pageable pageable) {
        Specification<PurchaseInvoice> spec = PurchaseInvoiceSpecification.filterPurchaseInvoices(
                supplier, supplierInvoiceNumber, dateFrom, dateTo, minTotal, maxTotal, itemId, deleted, createdBy);
        return purchaseInvoiceRepository.findAll(spec, pageable)
                .map(this::mapToResponseDTO);
    }

    // ============================================================
    // 6. حذف نهائي — مع flush/clear لمنع StaleStateException
    // ============================================================
    @Override
    @Transactional
    public void permanentDelete(Integer purchaseId) {
        PurchaseInvoice invoice = purchaseInvoiceRepository.findByIdWithItemsForUpdate(purchaseId)
                .orElseThrow(() -> new PurchaseInvoiceNotFoundException(
                        "فاتورة الشراء غير موجودة | Invoice not found: " + purchaseId));

        if (!Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new IllegalStateException("لا يمكن حذف فاتورة نشطة. قم بإلغائها أولاً.");
        }

        /* 1. جمع batchIds + التحقق من عدم وجود ACTIVE deductions */
        List<Integer> batchIds = new ArrayList<>();
        for (PurchaseInvoiceItem item : invoice.getItems()) {
            ItemBatch batch = item.getBatch();
            if (batch != null) {
                boolean hasActiveDeductions = exportBatchDeductionRepository
                        .existsByBatchAndStatus(batch, DeductionStatus.ACTIVE);
                if (hasActiveDeductions) {
                    throw new InvoiceHasActiveDeductionsException(
                            String.format("لا يمكن حذف الفاتورة لأن الدفعة رقم [%s] مستخدمة في صرفيات سابقة نشطة. " +
                                            "قم بإلغاء فاتورة الصرف أولاً ثم أعد المحاولة.",
                                    batch.getBatchNumber()));
                }
                batchIds.add(batch.getBatchId());
            }
        }

        /* 2. حذف الاستقطاعات الملغاة (REVERSED) */
        if (!batchIds.isEmpty()) {
            exportBatchDeductionRepository.deleteByBatchIdInAndStatus(
                    batchIds, DeductionStatus.REVERSED);
        }

        /* 3. حذف حركات المخزون المرتبطة بالدفعات */
        if (!batchIds.isEmpty()) {
            inventoryRepository.deleteByBatchIds(batchIds);
        }

        /* 4. حذف أصناف الفاتورة (bulk SQL) */
        purchaseInvoiceItemRepository.deleteByPurchaseInvoicePurchaseId(purchaseId);

        /* 5. حذف الدفعات (bulk SQL) */
        if (!batchIds.isEmpty()) {
            itemBatchRepository.deleteAllByIdInBatch(batchIds);
        }

        /* ✅ 6. flush + clear لفصل كل الكيانات المُدارة قبل deleteById */
        entityManager.flush();
        entityManager.clear();

        /* 7. حذف الفاتورة بالمعرّف */
        purchaseInvoiceRepository.deleteById(purchaseId);

        log.warn("تم حذف فاتورة الشراء رقم [{}] نهائياً (مع حذف استقطاعاتها الملغاة وحركات مخزونها)", purchaseId);
    }

    // ============================================================
    // 7. Mapper
    // ============================================================
    private PurchaseInvoiceResponseDTO mapToResponseDTO(PurchaseInvoice invoice) {
        String createdByUsername = "غير محدد";
        UserAccount user = invoice.getCreatedBy();

        if (user != null) {
            try {
                if (!Hibernate.isInitialized(user)) {
                    Hibernate.initialize(user);
                }
                String username = user.getUsername();
                createdByUsername = (username != null) ? username : "غير محدد";
            } catch (jakarta.persistence.EntityNotFoundException e) {
                createdByUsername = "مستخدم محذوف";
            } catch (Exception e) {
                createdByUsername = "غير معروف";
            }
        }

        List<PurchaseInvoiceItemResponseDTO> itemDTOs = invoice.getItems() != null ?
                invoice.getItems().stream()
                        .map(item -> PurchaseInvoiceItemResponseDTO.builder()
                                .purchaseItemId(item.getPurchaseItemId())
                                .itemId(item.getItem() != null ? item.getItem().getItemId() : null)
                                .batchId(item.getBatch() != null ? item.getBatch().getBatchId() : null)
                                .batchNumber(item.getBatchNumber())
                                .itemName(item.getItem() != null ? item.getItem().getItemName() : null)
                                .expiryDate(item.getExpiryDate())
                                .quantity(item.getQuantity())
                                .unitPurchasePrice(item.getUnitPurchasePrice())
                                .minSalePrice(item.getMinSalePrice())
                                .subtotal(item.getSubtotal())
                                .build())
                        .collect(Collectors.toList()) : new ArrayList<>();

        return PurchaseInvoiceResponseDTO.builder()
                .purchaseId(invoice.getPurchaseId())
                .purchaseDate(invoice.getPurchaseDate())
                .supplier(invoice.getSupplier())
                .supplierInvoiceNumber(invoice.getSupplierInvoiceNumber())
                .totalAmount(invoice.getTotalAmount())
                .createdByUsername(createdByUsername)
                .items(itemDTOs)
                .deleted(invoice.getDeleted())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PurchaseInvoiceSummaryDTO> searchSummaries(
            String supplier, String supplierInvoiceNumber,
            LocalDate dateFrom, LocalDate dateTo,
            BigDecimal minTotal, BigDecimal maxTotal,
            Integer itemId, Boolean deleted,
            String createdBy,
            Pageable pageable) {
        return purchaseInvoiceRepository.findSummaries(
                blankToNull(supplier),
                blankToNull(supplierInvoiceNumber),
                dateFrom, dateTo,
                minTotal, maxTotal,
                itemId, deleted,
                blankToNull(createdBy),
                pageable);
    }

    private String blankToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }
}