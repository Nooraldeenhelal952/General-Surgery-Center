package com.general.surgerycenter.item.service.export_invoice_service;

import com.general.surgerycenter.inventory.entity.Inventory;
import com.general.surgerycenter.inventory.entity.InventoryReferenceType;
import com.general.surgerycenter.inventory.entity.TransactionType;
import com.general.surgerycenter.inventory.repository.InventoryRepository;
import com.general.surgerycenter.item.entity.BatchStatus;
import com.general.surgerycenter.item.entity.DeductionStatus;
import com.general.surgerycenter.item.entity.ExportBatchDeduction;
import com.general.surgerycenter.item.entity.ExportInvoice;
import com.general.surgerycenter.item.entity.ExportInvoiceItem;
import com.general.surgerycenter.item.entity.InvoiceType;
import com.general.surgerycenter.item.entity.Item;
import com.general.surgerycenter.item.entity.ItemBatch;
import com.general.surgerycenter.item.exception.ExportInvoiceAlreadyExistsException;
import com.general.surgerycenter.item.exception.ExportInvoiceNotFoundException;
import com.general.surgerycenter.item.exception.InsufficientStockException;
import com.general.surgerycenter.item.exception.InvoiceAlreadyCancelledException;
import com.general.surgerycenter.item.exception.PriceBelowMinSaleException;
import com.general.surgerycenter.item.exception.ResourceNotFoundException;
import com.general.surgerycenter.item.repository.ExportBatchDeductionRepository;
import com.general.surgerycenter.item.repository.ExportInvoiceEquipmentRepository;
import com.general.surgerycenter.item.repository.ExportInvoiceItemRepository;
import com.general.surgerycenter.item.repository.ExportInvoiceRepository;
import com.general.surgerycenter.item.repository.ItemBatchRepository;
import com.general.surgerycenter.item.request_dto.ExportInvoiceRequestDTO;
import com.general.surgerycenter.item.response_dto.AvailableSurgeryForDispenseDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceResponseDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceSummaryDTO;
import com.general.surgerycenter.item.service.invoice_common.InvoiceDeductionProcessor;
import com.general.surgerycenter.item.service.item_batch_service.ItemBatchService;
import com.general.surgerycenter.item.specification.ExportInvoiceSpecification;
import com.general.surgerycenter.surgery.entity.Surgery;
import com.general.surgerycenter.surgery.entity.SurgeryStatus;
import com.general.surgerycenter.surgery.exceptions.SurgeryNotFoundException;
import com.general.surgerycenter.surgery.repository.SurgeryRepository;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.exception.UserNotFoundException;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ExportInvoiceServiceImpl implements ExportInvoiceService {

    private final ExportInvoiceRepository exportInvoiceRepository;
    private final ExportInvoiceItemRepository exportInvoiceItemRepository;
    private final ExportBatchDeductionRepository exportBatchDeductionRepository;
    private final ExportInvoiceEquipmentRepository exportInvoiceEquipmentRepository;
    private final ItemBatchRepository itemBatchRepository;
    private final SurgeryRepository surgeryRepository;
    private final UserAccountRepository userRepository;
    private final InventoryRepository inventoryRepository;
    private final ItemBatchService itemBatchService;
    private final InvoiceDeductionProcessor deductionProcessor;
    private final Clock clock;

    @PersistenceContext
    private EntityManager entityManager;

    // ============================================================
    // 1. إنشاء فاتورة صرف
    // ============================================================
    @Override
    @Transactional
    public ExportInvoiceResponseDTO createDispenseInvoice(ExportInvoiceRequestDTO dto, Integer currentUserId) {

        Surgery surgery = surgeryRepository.findById(dto.getSurgeryId())
                .orElseThrow(() -> new SurgeryNotFoundException("العملية الجراحية غير موجودة: " + dto.getSurgeryId()));

        entityManager.lock(surgery, LockModeType.PESSIMISTIC_WRITE);

        if (surgery.getSurgeryStatus() == SurgeryStatus.CANCELLED) {
            throw new IllegalStateException("لا يمكن إنشاء فاتورة صرف لعملية ملغاة");
        }

        exportInvoiceRepository.findActiveBySurgeryId(dto.getSurgeryId())
                .ifPresent(existing -> {
                    throw new ExportInvoiceAlreadyExistsException(
                            "يوجد بالفعل فاتورة صرف نشطة لهذه العملية برقم: " + existing.getInvoiceId());
                });

        UserAccount creator = userRepository.findById(currentUserId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود: " + currentUserId));

        ExportInvoice invoice = ExportInvoice.builder()
                .surgery(surgery)
                .invoiceType(InvoiceType.SURGERY)
                .createdBy(creator)
                .exportDate(dto.getExportDate() != null ? dto.getExportDate() : LocalDate.now(clock))
                .deleted(false)
                .totalAmount(BigDecimal.ZERO)
                .items(new ArrayList<>())
                .equipmentUsages(new ArrayList<>())
                .build();

        deductionProcessor.buildItemsAndEquipment(invoice, dto.getItems(), dto.getEquipmentUsages());

        ExportInvoice saved = exportInvoiceRepository.save(invoice);

        deductionProcessor.processBatchDeductionsUsingSelection(
                saved, dto.getItems(), InvoiceDeductionProcessor.InvoiceTypeConfig.EXPORT);

        deductionProcessor.recalculateTotal(saved);
        saved = exportInvoiceRepository.save(saved);

        log.info("تم إنشاء فاتورة الصرف رقم [{}] للعملية [{}] (حالة: {}) — إجمالي: [{}]",
                saved.getInvoiceId(), dto.getSurgeryId(), surgery.getSurgeryStatus(), saved.getTotalAmount());
        return deductionProcessor.mapToResponseDTO(saved);
    }

    // ============================================================
    // 2. تعديل فاتورة صرف
    // ✅ FIX: pessimistic lock على العملية + التحقق من حالتها
    // ============================================================
    @Override
    @Transactional
    public ExportInvoiceResponseDTO updateDispenseInvoice(Integer invoiceId,
                                                          ExportInvoiceRequestDTO dto,
                                                          Integer currentUserId) {

        ExportInvoice invoice = exportInvoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة الصرف غير موجودة: " + invoiceId));

        if (invoice.getInvoiceType() == InvoiceType.FREE_SALE) {
            throw new IllegalArgumentException(
                    "هذه فاتورة بيع حر. استخدم /api/free-sales/update/" + invoiceId);
        }
        if (Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new InvoiceAlreadyCancelledException("لا يمكن تعديل فاتورة ملغاة");
        }
        if (invoice.getSurgery() == null ||
                !invoice.getSurgery().getSurgeryId().equals(dto.getSurgeryId())) {
            throw new IllegalArgumentException("لا يمكن تغيير العملية الجراحية المرتبطة بالفاتورة");
        }

        // ✅ التحقق من حالة العملية (مع lock)
        Surgery surgery = surgeryRepository.findById(dto.getSurgeryId())
                .orElseThrow(() -> new SurgeryNotFoundException("العملية الجراحية غير موجودة: " + dto.getSurgeryId()));
        entityManager.lock(surgery, LockModeType.PESSIMISTIC_WRITE);

        if (surgery.getSurgeryStatus() == SurgeryStatus.CANCELLED) {
            throw new IllegalStateException("لا يمكن تعديل فاتورة صرف لعملية ملغاة");
        }

        deductionProcessor.reverseDeductionsForUpdate(
                invoice, InvoiceDeductionProcessor.InvoiceTypeConfig.EXPORT);

        exportBatchDeductionRepository.deleteByInvoiceItemExportInvoiceInvoiceId(invoiceId);
        exportInvoiceEquipmentRepository.deleteByExportInvoiceInvoiceId(invoiceId);
        exportInvoiceItemRepository.deleteByExportInvoiceInvoiceId(invoiceId);

        ExportInvoice fresh = exportInvoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة الصرف غير موجودة: " + invoiceId));

        fresh.setExportDate(dto.getExportDate() != null ? dto.getExportDate() : fresh.getExportDate());
        fresh.getItems().clear();
        fresh.getEquipmentUsages().clear();

        deductionProcessor.buildItemsAndEquipment(fresh, dto.getItems(), dto.getEquipmentUsages());

        ExportInvoice saved = exportInvoiceRepository.save(fresh);

        deductionProcessor.processBatchDeductionsUsingSelection(
                saved, dto.getItems(), InvoiceDeductionProcessor.InvoiceTypeConfig.EXPORT);

        deductionProcessor.recalculateTotal(saved);
        saved = exportInvoiceRepository.save(saved);

        log.warn("تم تعديل فاتورة الصرف رقم [{}] بواسطة المستخدم [{}]", invoiceId, currentUserId);
        return deductionProcessor.mapToResponseDTO(saved);
    }

    // ============================================================
    // 3. processBatchDeductions (FEFO) — منطق export-specific
    // ============================================================
    @Override
    @Transactional
    public void processBatchDeductions(Integer invoiceItemId) {
        ExportInvoiceItem invoiceItem = exportInvoiceItemRepository.findById(invoiceItemId)
                .orElseThrow(() -> new ResourceNotFoundException("بند الفاتورة غير موجود: " + invoiceItemId));
        processBatchDeductionsFEFO(invoiceItem);
    }

    private void processBatchDeductionsFEFO(ExportInvoiceItem invoiceItem) {
        Integer invoiceItemId = invoiceItem.getInvoiceItemId();

        List<ExportBatchDeduction> existingDeductions =
                exportBatchDeductionRepository.findByInvoiceItemInvoiceItemId(invoiceItemId);
        if (existingDeductions != null && !existingDeductions.isEmpty()) {
            throw new IllegalStateException(
                    String.format("الخصومات نُفِّذت بالفعل لهذا البند [%d]", invoiceItemId));
        }

        Item item = invoiceItem.getItem();
        BigDecimal remainingToDeduct = invoiceItem.getQuantity();

        List<ItemBatch> availableBatches = itemBatchRepository.findAvailableBatchesFEFO(
                item.getItemId(), LocalDate.now(clock));

        BigDecimal totalAvailable = availableBatches.stream()
                .map(ItemBatch::getQuantity)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (totalAvailable.compareTo(remainingToDeduct) < 0) {
            throw new InsufficientStockException(String.format(
                    "الكمية المتاحة للصنف [%s] هي [%s] والمطلوب [%s]",
                    item.getItemName(), totalAvailable, remainingToDeduct));
        }

        for (ItemBatch batch : availableBatches) {
            if (remainingToDeduct.compareTo(BigDecimal.ZERO) <= 0) break;

            if (invoiceItem.getUnitPrice().compareTo(batch.getMinSalePrice()) < 0) {
                throw new PriceBelowMinSaleException(String.format(
                        "سعر البيع [%s] أقل من أدنى سعر للدفعة [%s] وهو [%s]",
                        invoiceItem.getUnitPrice(), batch.getBatchNumber(), batch.getMinSalePrice()));
            }

            BigDecimal amountFromThisBatch = remainingToDeduct.min(batch.getQuantity());
            itemBatchService.deductQuantity(batch.getBatchId(), amountFromThisBatch);

            BigDecimal unitCostSnapshot = batch.getPurchasePrice();
            BigDecimal capitalUsed = unitCostSnapshot.multiply(amountFromThisBatch);
            BigDecimal profit = invoiceItem.getUnitPrice().subtract(unitCostSnapshot)
                    .multiply(amountFromThisBatch);

            exportBatchDeductionRepository.save(ExportBatchDeduction.builder()
                    .invoiceItem(invoiceItem)
                    .batch(batch)
                    .quantityDeducted(amountFromThisBatch)
                    .unitCostSnapshot(unitCostSnapshot)
                    .capitalUsed(capitalUsed)
                    .profit(profit)
                    .status(DeductionStatus.ACTIVE)
                    .build());

            inventoryRepository.save(Inventory.builder()
                    .batch(batch)
                    .quantity(amountFromThisBatch)
                    .unitCostSnapshot(batch.getPurchasePrice())
                    .transactionDate(invoiceItem.getExportInvoice().getExportDate())
                    .transactionType(TransactionType.OUT)
                    .referenceType(InventoryReferenceType.EXPORT_INVOICE)
                    .referenceId(invoiceItem.getExportInvoice().getInvoiceId())
                    .createdBy(invoiceItem.getExportInvoice().getCreatedBy())
                    .build());

            remainingToDeduct = remainingToDeduct.subtract(amountFromThisBatch);
        }
    }

    // ============================================================
    // 4. Soft delete (reverse)
    // ============================================================
    @Override
    @Transactional
    public void reverseDispenseInvoice(Integer invoiceId) {

        ExportInvoice invoice = exportInvoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة الصرف غير موجودة: " + invoiceId));

        if (invoice.getInvoiceType() == InvoiceType.FREE_SALE) {
            throw new IllegalArgumentException(
                    "هذه فاتورة بيع حر. استخدم /api/free-sales/reverse/" + invoiceId);
        }

        if (Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new InvoiceAlreadyCancelledException("الفاتورة ملغاة بالفعل");
        }

        LocalDate today = LocalDate.now(clock);

        for (ExportInvoiceItem item : invoice.getItems()) {
            for (ExportBatchDeduction deduction : item.getDeductions()) {
                if (deduction.getStatus() == DeductionStatus.ACTIVE) {
                    itemBatchService.restoreQuantity(
                            deduction.getBatch().getBatchId(), deduction.getQuantityDeducted());

                    inventoryRepository.save(Inventory.builder()
                            .batch(deduction.getBatch())
                            .quantity(deduction.getQuantityDeducted())
                            .unitCostSnapshot(deduction.getUnitCostSnapshot())
                            .transactionDate(today)
                            .transactionType(TransactionType.IN)
                            .referenceType(InventoryReferenceType.EXPORT_INVOICE_REVERSE)
                            .referenceId(invoiceId)
                            .createdBy(invoice.getCreatedBy())
                            .notes("إلغاء فاتورة صرف رقم: " + invoiceId)
                            .build());

                    deduction.setStatus(DeductionStatus.REVERSED);
                    exportBatchDeductionRepository.save(deduction);
                }
            }
        }

        invoice.setDeleted(true);
        exportInvoiceRepository.save(invoice);
        log.warn("تم إلغاء فاتورة الصرف رقم [{}] (soft delete)", invoiceId);
    }

    // ============================================================
    // 5. استعادة فاتورة صرف ملغاة
    // ============================================================
    @Override
    @Transactional
    public void restoreDispenseInvoice(Integer invoiceId) {

        ExportInvoice invoice = exportInvoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة الصرف غير موجودة: " + invoiceId));

        if (invoice.getInvoiceType() == InvoiceType.FREE_SALE) {
            throw new IllegalArgumentException(
                    "هذه فاتورة بيع حر. استخدم /api/free-sales/restore/" + invoiceId);
        }

        if (!Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new IllegalStateException("الفاتورة نشطة بالفعل — لا تحتاج استعادة");
        }

        Surgery surgery = invoice.getSurgery();
        if (surgery == null) {
            throw new IllegalStateException("لا يمكن الاستعادة — الفاتورة لا ترتبط بعملية جراحية");
        }
        if (Boolean.TRUE.equals(surgery.getDeleted())) {
            throw new IllegalStateException("لا يمكن الاستعادة — العملية الأصلية محذوفة");
        }
        if (surgery.getSurgeryStatus() == SurgeryStatus.CANCELLED) {
            throw new IllegalStateException("لا يمكن الاستعادة — العملية الأصلية ملغاة");
        }

        Optional<ExportInvoice> otherActive =
                exportInvoiceRepository.findActiveBySurgeryId(surgery.getSurgeryId());
        if (otherActive.isPresent() && !otherActive.get().getInvoiceId().equals(invoiceId)) {
            throw new IllegalStateException(
                    "لا يمكن الاستعادة — توجد فاتورة صرف نشطة أخرى لنفس العملية برقم: "
                            + otherActive.get().getInvoiceId());
        }

        LocalDate today = LocalDate.now(clock);
        List<ExportBatchDeduction> toRestore = new ArrayList<>();

        for (ExportInvoiceItem item : invoice.getItems()) {
            for (ExportBatchDeduction deduction : item.getDeductions()) {
                if (deduction.getStatus() != DeductionStatus.REVERSED) continue;

                ItemBatch batch = deduction.getBatch();
                if (batch == null) {
                    throw new IllegalStateException(
                            "استقطاع بدون دفعة مرتبطة (deductionId=" + deduction.getDeductionId() + ")");
                }

                if (batch.getExpiryDate() != null && batch.getExpiryDate().isBefore(today)) {
                    throw new IllegalStateException(String.format(
                            "لا يمكن الاستعادة — الدفعة [%s] انتهت صلاحيتها بتاريخ %s",
                            batch.getBatchNumber(), batch.getExpiryDate()));
                }
                if (batch.getStatus() == BatchStatus.WRITTEN_OFF) {
                    throw new IllegalStateException(String.format(
                            "لا يمكن الاستعادة — الدفعة [%s] تم التخلص منها", batch.getBatchNumber()));
                }
                if (batch.getStatus() == BatchStatus.CANCELLED) {
                    throw new IllegalStateException(String.format(
                            "لا يمكن الاستعادة — الدفعة [%s] ملغاة (فاتورة الشراء الأصلية ملغاة)",
                            batch.getBatchNumber()));
                }
                if (batch.getStatus() == BatchStatus.EXPIRED) {
                    throw new IllegalStateException(String.format(
                            "لا يمكن الاستعادة — الدفعة [%s] منتهية الصلاحية", batch.getBatchNumber()));
                }

                if (batch.getQuantity().compareTo(deduction.getQuantityDeducted()) < 0) {
                    throw new IllegalStateException(String.format(
                            "لا يمكن الاستعادة — الكمية المتاحة في الدفعة [%s] (%s) أقل من المطلوب (%s)",
                            batch.getBatchNumber(), batch.getQuantity(), deduction.getQuantityDeducted()));
                }

                toRestore.add(deduction);
            }
        }

        if (toRestore.isEmpty()) {
            throw new IllegalStateException("لا يوجد استقطاعات ملغاة قابلة للاستعادة لهذه الفاتورة");
        }

        for (ExportBatchDeduction deduction : toRestore) {
            itemBatchService.deductQuantity(
                    deduction.getBatch().getBatchId(), deduction.getQuantityDeducted());

            inventoryRepository.save(Inventory.builder()
                    .batch(deduction.getBatch())
                    .quantity(deduction.getQuantityDeducted())
                    .unitCostSnapshot(deduction.getUnitCostSnapshot())
                    .transactionDate(today)
                    .transactionType(TransactionType.OUT)
                    .referenceType(InventoryReferenceType.EXPORT_INVOICE)
                    .referenceId(invoiceId)
                    .createdBy(invoice.getCreatedBy())
                    .notes("استعادة فاتورة صرف رقم: " + invoiceId)
                    .build());

            deduction.setStatus(DeductionStatus.ACTIVE);
            exportBatchDeductionRepository.save(deduction);
        }

        invoice.setDeleted(false);
        exportInvoiceRepository.save(invoice);

        log.info("تم استعادة فاتورة الصرف رقم [{}] — تم خصم {} دفعة", invoiceId, toRestore.size());
    }

    // ============================================================
    // 6. Hard delete
    // ============================================================
    @Override
    @Transactional
    public void permanentDeleteInvoice(Integer invoiceId) {

        ExportInvoice invoice = exportInvoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة الصرف غير موجودة: " + invoiceId));

        if (invoice.getInvoiceType() == InvoiceType.FREE_SALE) {
            throw new IllegalArgumentException(
                    "هذه فاتورة بيع حر. استخدم /api/free-sales/permanent/" + invoiceId);
        }

        if (!Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new IllegalStateException(
                    "لا يمكن حذف فاتورة نشطة. قم بإلغائها أولاً (soft delete).");
        }

        for (ExportInvoiceItem item : invoice.getItems()) {
            for (ExportBatchDeduction deduction : item.getDeductions()) {
                if (deduction.getStatus() != DeductionStatus.REVERSED) {
                    throw new IllegalStateException(
                            "لا يمكن الحذف النهائي — يوجد خصم نشط للدفعة ["
                                    + deduction.getBatch().getBatchNumber() + "]");
                }
            }
        }

        inventoryRepository.deleteByReferenceTypeInAndReferenceId(
                List.of(InventoryReferenceType.EXPORT_INVOICE,
                        InventoryReferenceType.EXPORT_INVOICE_REVERSE),
                invoiceId);

        exportBatchDeductionRepository.deleteByInvoiceItemExportInvoiceInvoiceId(invoiceId);
        exportInvoiceEquipmentRepository.deleteByExportInvoiceInvoiceId(invoiceId);
        exportInvoiceItemRepository.deleteByExportInvoiceInvoiceId(invoiceId);
        exportInvoiceRepository.hardDeleteById(invoiceId);

        log.warn("تم حذف فاتورة الصرف رقم [{}] نهائيًا (hard delete)", invoiceId);
    }

    // ============================================================
    // 7. حذف كل فواتير الصرف لعملية
    // ============================================================
    @Override
    @Transactional
    public void deleteAllInvoicesForSurgery(Integer surgeryId) {

        List<ExportInvoice> invoices = exportInvoiceRepository.findAllBySurgerySurgeryId(surgeryId);

        if (invoices.isEmpty()) return;

        for (ExportInvoice inv : invoices) {
            if (!Boolean.TRUE.equals(inv.getDeleted())) {
                throw new IllegalStateException(
                        "لا يمكن حذف العملية لوجود فاتورة صرف نشطة (رقم " + inv.getInvoiceId()
                                + "). اطلب من أمين المخزن حذف فاتورة الصرف أولاً.");
            }
        }

        for (ExportInvoice inv : invoices) {
            permanentDeleteInvoice(inv.getInvoiceId());
        }

        log.info("تم حذف {} فاتورة صرف مرتبطة بالعملية #{}", invoices.size(), surgeryId);
    }

    // ============================================================
    // 8. قراءة
    // ============================================================
    @Override
    @Transactional(readOnly = true)
    public ExportInvoiceResponseDTO getInvoiceById(Integer invoiceId) {
        ExportInvoice invoice = exportInvoiceRepository.findByIdWithEverything(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة الصرف غير موجودة: " + invoiceId));
        return deductionProcessor.mapToResponseDTO(invoice);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ExportInvoiceResponseDTO> searchInvoices(
            Integer invoiceId, Integer surgeryId, String patientFullName, String doctorFullName,
            String surgeryType, String roomNumber,
            LocalDate surgeryDateFrom, LocalDate surgeryDateTo,
            LocalDate exportDateFrom, LocalDate exportDateTo,
            Boolean showDeleted, Pageable pageable) {

        Specification<ExportInvoice> spec = ExportInvoiceSpecification.filterExportInvoices(
                invoiceId, surgeryId, patientFullName, doctorFullName, surgeryType, roomNumber,
                surgeryDateFrom, surgeryDateTo,
                exportDateFrom, exportDateTo, showDeleted);

        return exportInvoiceRepository.findAll(spec, pageable)
                .map(deductionProcessor::mapToResponseDTO);
    }

    // ============================================================
    // 9. العمليات المتاحة للصرف — ✨ معدّل
    // ============================================================
    @Override
    @Transactional(readOnly = true)
    public List<AvailableSurgeryForDispenseDTO> getAvailableSurgeriesForDispense(boolean includeHidden) {
        List<SurgeryStatus> statuses = List.of(
                SurgeryStatus.SCHEDULED,
                SurgeryStatus.IN_PROGRESS,
                SurgeryStatus.COMPLETED
        );

        List<Surgery> surgeries = exportInvoiceRepository.findAllSurgeriesForDispense(statuses);
        if (surgeries.isEmpty()) return List.of();

        // ✅ batch fetch للفواتير النشطة (بدل N+1)
        List<Integer> surgeryIds = surgeries.stream()
                .map(Surgery::getSurgeryId)
                .collect(Collectors.toList());

        Map<Integer, ExportInvoice> invoicesBySurgery = exportInvoiceRepository
                .findActiveBySurgeryIds(surgeryIds)
                .stream()
                .filter(inv -> inv.getSurgery() != null)
                .collect(Collectors.toMap(
                        inv -> inv.getSurgery().getSurgeryId(),
                        inv -> inv,
                        (a, b) -> a
                ));

        return surgeries.stream()
                .filter(s -> includeHidden || !Boolean.TRUE.equals(s.getHiddenFromDispense()))
                .map(s -> mapSurgeryToAvailableDTO(s, invoicesBySurgery.get(s.getSurgeryId())))
                .collect(Collectors.toList());
    }

    // ============================================================
    // 9.b إخفاء/إظهار عملية من شاشة الصرف
    // ============================================================
    @Override
    @Transactional
    public void hideSurgeryFromDispense(Integer surgeryId) {
        Surgery surgery = surgeryRepository.findById(surgeryId)
                .orElseThrow(() -> new SurgeryNotFoundException("العملية غير موجودة: " + surgeryId));
        surgery.setHiddenFromDispense(true);
        surgeryRepository.save(surgery);
        log.info("تم إخفاء العملية #{} من شاشة الصرف", surgeryId);
    }

    @Override
    @Transactional
    public void showSurgeryInDispense(Integer surgeryId) {
        Surgery surgery = surgeryRepository.findById(surgeryId)
                .orElseThrow(() -> new SurgeryNotFoundException("العملية غير موجودة: " + surgeryId));
        surgery.setHiddenFromDispense(false);
        surgeryRepository.save(surgery);
        log.info("تم إظهار العملية #{} في شاشة الصرف", surgeryId);
    }

    // ============================================================
    // 9.c Mapping
    // ============================================================
    private AvailableSurgeryForDispenseDTO mapSurgeryToAvailableDTO(Surgery surgery,
                                                                    ExportInvoice invoice) {
        return AvailableSurgeryForDispenseDTO.builder()
                .surgeryId(surgery.getSurgeryId())
                .surgeryDate(surgery.getSurgeryDate())
                .phase(surgery.getPhase())
                .surgeryStatus(surgery.getSurgeryStatus())
                .patientId(surgery.getPatient() != null ? surgery.getPatient().getPatientID() : null)
                .patientName(surgery.getPatient() != null ? surgery.getPatient().getPatientFullName() : null)
                .doctorId(surgery.getDoctor() != null ? surgery.getDoctor().getDoctorId() : null)
                .doctorName(surgery.getDoctor() != null ? surgery.getDoctor().getDoctorFullName() : null)
                .surgeryTypeName(surgery.getSurgeryType() != null ? surgery.getSurgeryType().getSurgeryTypeName() : null)
                .operationRoomNumber(surgery.getOperationRoom() != null ? surgery.getOperationRoom().getRoomNumber() : null)
                .recoveryRoomNumber(surgery.getRecoveryRoom() != null ? surgery.getRecoveryRoom().getRoomNumber() : null)
                .hasInvoice(invoice != null)
                .invoiceId(invoice != null ? invoice.getInvoiceId() : null)
                .hidden(Boolean.TRUE.equals(surgery.getHiddenFromDispense()))
                .build();
    }

    // ============================================================
    // 10. دوال مساعدة
    // ============================================================
    @Override
    @Transactional(readOnly = true)
    public boolean hasActiveInvoiceForSurgery(Integer surgeryId) {
        return exportInvoiceRepository.existsActiveBySurgeryId(surgeryId);
    }

    @Override
    @Transactional
    public void reverseActiveInvoiceForSurgery(Integer surgeryId) {
        Optional<ExportInvoice> invoiceOpt = exportInvoiceRepository.findActiveBySurgeryId(surgeryId);
        if (invoiceOpt.isPresent()) {
            reverseDispenseInvoice(invoiceOpt.get().getInvoiceId());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ExportInvoiceSummaryDTO> searchSummary(
            Integer invoiceId, Integer surgeryId,
            String patientFullName, String doctorFullName,
            LocalDate exportDateFrom, LocalDate exportDateTo,
            Boolean showDeleted, Pageable pageable) {
        return exportInvoiceRepository.findInvoicesSummary(
                InvoiceType.SURGERY,
                Boolean.TRUE.equals(showDeleted),
                invoiceId, surgeryId,
                blankToNull(patientFullName),
                blankToNull(doctorFullName),
                null,
                exportDateFrom, exportDateTo, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ExportInvoiceSummaryDTO> searchFreeSaleSummary(
            Integer invoiceId, String customerName,
            LocalDate exportDateFrom, LocalDate exportDateTo,
            Boolean showDeleted, Pageable pageable) {
        return exportInvoiceRepository.findInvoicesSummary(
                InvoiceType.FREE_SALE,
                Boolean.TRUE.equals(showDeleted),
                invoiceId, null,
                null, null,
                blankToNull(customerName),
                exportDateFrom, exportDateTo, pageable);
    }

    private String blankToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Integer, ExportInvoiceResponseDTO> getInvoicesByIds(List<Integer> invoiceIds) {
        if (invoiceIds == null || invoiceIds.isEmpty()) return Map.of();

        List<ExportInvoice> invoices = exportInvoiceRepository.findAllByIdsWithAssociations(invoiceIds);

        Map<Integer, ExportInvoiceResponseDTO> result = new HashMap<>(invoices.size());
        for (ExportInvoice invoice : invoices) {
            try {
                result.put(invoice.getInvoiceId(), deductionProcessor.mapToResponseDTO(invoice));
            } catch (Exception e) {
                log.warn("فشل تحويل فاتورة #{}: {}", invoice.getInvoiceId(), e.getMessage(), e);
            }
        }
        return result;
    }
}