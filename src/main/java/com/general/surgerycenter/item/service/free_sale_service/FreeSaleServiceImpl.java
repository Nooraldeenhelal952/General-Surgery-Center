package com.general.surgerycenter.item.service.free_sale_service;

import com.general.surgerycenter.inventory.entity.Inventory;
import com.general.surgerycenter.inventory.entity.InventoryReferenceType;
import com.general.surgerycenter.inventory.entity.TransactionType;
import com.general.surgerycenter.inventory.repository.InventoryRepository;
import com.general.surgerycenter.item.entity.BatchStatus;
import com.general.surgerycenter.item.entity.Customer;
import com.general.surgerycenter.item.entity.DeductionStatus;
import com.general.surgerycenter.item.entity.ExportBatchDeduction;
import com.general.surgerycenter.item.entity.ExportInvoice;
import com.general.surgerycenter.item.entity.ExportInvoiceItem;
import com.general.surgerycenter.item.entity.InvoiceType;
import com.general.surgerycenter.item.entity.ItemBatch;
import com.general.surgerycenter.item.exception.ExportInvoiceNotFoundException;
import com.general.surgerycenter.item.exception.InvoiceAlreadyCancelledException;
import com.general.surgerycenter.item.repository.ExportBatchDeductionRepository;
import com.general.surgerycenter.item.repository.ExportInvoiceEquipmentRepository;
import com.general.surgerycenter.item.repository.ExportInvoiceItemRepository;
import com.general.surgerycenter.item.repository.ExportInvoiceRepository;
import com.general.surgerycenter.item.request_dto.FreeSaleRequestDTO;
import com.general.surgerycenter.item.response_dto.CustomerResponseDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceResponseDTO;
import com.general.surgerycenter.item.service.customer_service.CustomerService;
import com.general.surgerycenter.item.service.invoice_common.InvoiceDeductionProcessor;
import com.general.surgerycenter.item.service.item_batch_service.ItemBatchService;
import com.general.surgerycenter.item.specification.FreeSaleSpecification;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.exception.UserNotFoundException;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import jakarta.persistence.EntityManager;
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
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class FreeSaleServiceImpl implements FreeSaleService {

    private final ExportInvoiceRepository exportInvoiceRepository;
    private final ExportBatchDeductionRepository exportBatchDeductionRepository;
    private final ExportInvoiceItemRepository exportInvoiceItemRepository;
    private final ExportInvoiceEquipmentRepository exportInvoiceEquipmentRepository;
    private final UserAccountRepository userRepository;
    private final InventoryRepository inventoryRepository;
    private final ItemBatchService itemBatchService;
    private final CustomerService customerService;
    private final InvoiceDeductionProcessor deductionProcessor;
    private final Clock clock;

    @PersistenceContext
    private EntityManager entityManager;

    // ============================================================
    // 1. إنشاء فاتورة بيع حر
    // ============================================================
    @Override
    @Transactional
    public ExportInvoiceResponseDTO createFreeSale(FreeSaleRequestDTO dto, Integer currentUserId) {

        if (dto.getCustomerId() == null &&
                (dto.getCustomerName() == null || dto.getCustomerName().trim().isEmpty())) {
            throw new IllegalArgumentException("اسم العميل أو اختيار عميل مطلوب");
        }

        UserAccount creator = userRepository.findById(currentUserId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود: " + currentUserId));

        CustomerInfo ci = resolveCustomer(dto);

        ExportInvoice invoice = ExportInvoice.builder()
                .surgery(null)
                .invoiceType(InvoiceType.FREE_SALE)
                .customer(ci.customer)
                .customerName(ci.name)
                .customerPhone(ci.phone)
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
                saved, dto.getItems(), InvoiceDeductionProcessor.InvoiceTypeConfig.FREE_SALE);

        deductionProcessor.recalculateTotal(saved);
        saved = exportInvoiceRepository.save(saved);

        log.info("تم إنشاء فاتورة بيع حر رقم [{}] للعميل [{}] — إجمالي: [{}]",
                saved.getInvoiceId(), ci.name, saved.getTotalAmount());

        return deductionProcessor.mapToResponseDTO(saved);
    }

    // ============================================================
    // 2. تعديل فاتورة بيع حر
    // ============================================================
    @Override
    @Transactional
    public ExportInvoiceResponseDTO updateFreeSale(Integer invoiceId,
                                                   FreeSaleRequestDTO dto,
                                                   Integer currentUserId) {

        ExportInvoice invoice = exportInvoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException(
                        "فاتورة البيع غير موجودة: " + invoiceId));

        if (invoice.getInvoiceType() != InvoiceType.FREE_SALE) {
            throw new IllegalArgumentException("هذه الفاتورة ليست فاتورة بيع حر");
        }
        if (Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new InvoiceAlreadyCancelledException("لا يمكن تعديل فاتورة ملغاة");
        }
        if (dto.getCustomerId() == null &&
                (dto.getCustomerName() == null || dto.getCustomerName().trim().isEmpty())) {
            throw new IllegalArgumentException("اسم العميل أو اختيار عميل مطلوب");
        }

        deductionProcessor.reverseDeductionsForUpdate(
                invoice, InvoiceDeductionProcessor.InvoiceTypeConfig.FREE_SALE);

        exportBatchDeductionRepository.deleteByInvoiceItemExportInvoiceInvoiceId(invoiceId);
        exportInvoiceEquipmentRepository.deleteByExportInvoiceInvoiceId(invoiceId);
        exportInvoiceItemRepository.deleteByExportInvoiceInvoiceId(invoiceId);

        ExportInvoice fresh = exportInvoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException(
                        "فاتورة البيع غير موجودة: " + invoiceId));

        CustomerInfo ci = resolveCustomer(dto);

        fresh.setCustomer(ci.customer);
        fresh.setCustomerName(ci.name);
        fresh.setCustomerPhone(ci.phone);
        fresh.setExportDate(dto.getExportDate() != null ? dto.getExportDate() : fresh.getExportDate());
        fresh.getItems().clear();
        fresh.getEquipmentUsages().clear();

        deductionProcessor.buildItemsAndEquipment(fresh, dto.getItems(), dto.getEquipmentUsages());

        ExportInvoice saved = exportInvoiceRepository.save(fresh);

        deductionProcessor.processBatchDeductionsUsingSelection(
                saved, dto.getItems(), InvoiceDeductionProcessor.InvoiceTypeConfig.FREE_SALE);

        deductionProcessor.recalculateTotal(saved);
        saved = exportInvoiceRepository.save(saved);

        log.warn("تم تعديل فاتورة البيع الحر [{}] بواسطة المستخدم [{}]", invoiceId, currentUserId);
        return deductionProcessor.mapToResponseDTO(saved);
    }

    // ============================================================
    // resolveCustomer — كما هو
    // ============================================================
    private static class CustomerInfo {
        Customer customer;
        String name;
        String phone;
    }

    private CustomerInfo resolveCustomer(FreeSaleRequestDTO dto) {
        CustomerInfo ci = new CustomerInfo();
        Integer resolvedId = dto.getCustomerId();

        if (resolvedId == null) {
            CustomerResponseDTO c = customerService.findOrCreate(
                    dto.getCustomerName().trim(),
                    dto.getCustomerPhone(),
                    dto.getCustomerNationalId());

            if (c == null) {
                ci.name = dto.getCustomerName().trim();
                ci.phone = dto.getCustomerPhone();
                return ci;
            }

            resolvedId = c.getCustomerId();
            ci.name = c.getName();
            ci.phone = c.getPhone();

            entityManager.flush();
        } else {
            CustomerResponseDTO c = customerService.getById(resolvedId);
            ci.name = c.getName();
            ci.phone = c.getPhone();
        }

        ci.customer = entityManager.getReference(Customer.class, resolvedId);
        return ci;
    }

    // ============================================================
    // 3. قراءة
    // ============================================================
    @Override
    @Transactional(readOnly = true)
    public Page<ExportInvoiceResponseDTO> searchFreeSales(
            Integer invoiceId, String customerName,
            LocalDate exportDateFrom, LocalDate exportDateTo,
            Boolean showDeleted, Pageable pageable) {

        Specification<ExportInvoice> spec = FreeSaleSpecification.filter(
                invoiceId, customerName, exportDateFrom, exportDateTo, showDeleted);

        return exportInvoiceRepository.findAll(spec, pageable)
                .map(deductionProcessor::mapToResponseDTO);
    }

    @Override
    @Transactional(readOnly = true)
    public ExportInvoiceResponseDTO getById(Integer invoiceId) {
        ExportInvoice invoice = exportInvoiceRepository.findByIdWithEverything(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة البيع غير موجودة: " + invoiceId));
        if (invoice.getInvoiceType() != InvoiceType.FREE_SALE) {
            throw new IllegalArgumentException("هذه الفاتورة ليست فاتورة بيع حر");
        }
        return deductionProcessor.mapToResponseDTO(invoice);
    }

    // ============================================================
    // 4. Soft delete
    // ============================================================
    @Override
    @Transactional
    public void reverseFreeSale(Integer invoiceId) {
        ExportInvoice invoice = exportInvoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة البيع غير موجودة: " + invoiceId));

        if (invoice.getInvoiceType() != InvoiceType.FREE_SALE) {
            throw new IllegalArgumentException("هذه الفاتورة ليست فاتورة بيع حر");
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
                            .referenceType(InventoryReferenceType.FREE_SALE_REVERSE)
                            .referenceId(invoiceId)
                            .createdBy(invoice.getCreatedBy())
                            .notes("إلغاء فاتورة بيع حر رقم: " + invoiceId)
                            .build());

                    deduction.setStatus(DeductionStatus.REVERSED);
                    exportBatchDeductionRepository.save(deduction);
                }
            }
        }

        invoice.setDeleted(true);
        exportInvoiceRepository.save(invoice);
        log.warn("تم إلغاء فاتورة البيع الحر رقم [{}] (soft delete)", invoiceId);
    }

    // ============================================================
    // 5. استعادة فاتورة بيع حر ملغاة
    // ============================================================
    @Override
    @Transactional
    public void restoreFreeSale(Integer invoiceId) {

        ExportInvoice invoice = exportInvoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة البيع غير موجودة: " + invoiceId));

        if (invoice.getInvoiceType() != InvoiceType.FREE_SALE) {
            throw new IllegalArgumentException("هذه الفاتورة ليست فاتورة بيع حر");
        }

        if (!Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new IllegalStateException("الفاتورة نشطة بالفعل — لا تحتاج استعادة");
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
                    .referenceType(InventoryReferenceType.FREE_SALE)
                    .referenceId(invoiceId)
                    .createdBy(invoice.getCreatedBy())
                    .notes("استعادة فاتورة بيع حر رقم: " + invoiceId)
                    .build());

            deduction.setStatus(DeductionStatus.ACTIVE);
            exportBatchDeductionRepository.save(deduction);
        }

        invoice.setDeleted(false);
        exportInvoiceRepository.save(invoice);

        log.info("تم استعادة فاتورة البيع الحر رقم [{}] — تم خصم {} دفعة", invoiceId, toRestore.size());
    }

    // ============================================================
    // 6. Hard delete
    // ============================================================
    @Override
    @Transactional
    public void permanentDeleteFreeSale(Integer invoiceId) {
        ExportInvoice invoice = exportInvoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة البيع غير موجودة: " + invoiceId));

        if (invoice.getInvoiceType() != InvoiceType.FREE_SALE) {
            throw new IllegalArgumentException("هذه الفاتورة ليست فاتورة بيع حر");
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
                List.of(InventoryReferenceType.FREE_SALE,
                        InventoryReferenceType.FREE_SALE_REVERSE),
                invoiceId);

        exportBatchDeductionRepository.deleteByInvoiceItemExportInvoiceInvoiceId(invoiceId);
        exportInvoiceEquipmentRepository.deleteByExportInvoiceInvoiceId(invoiceId);
        exportInvoiceItemRepository.deleteByExportInvoiceInvoiceId(invoiceId);
        exportInvoiceRepository.hardDeleteById(invoiceId);

        log.warn("تم حذف فاتورة البيع الحر رقم [{}] نهائيًا (hard delete)", invoiceId);
    }
}