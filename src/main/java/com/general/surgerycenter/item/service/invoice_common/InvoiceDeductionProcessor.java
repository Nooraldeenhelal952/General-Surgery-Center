package com.general.surgerycenter.item.service.invoice_common;


import com.general.surgerycenter.equipment.entity.Equipment;
import com.general.surgerycenter.equipment.repository.EquipmentRepository;
import com.general.surgerycenter.inventory.entity.Inventory;
import com.general.surgerycenter.inventory.entity.InventoryReferenceType;
import com.general.surgerycenter.inventory.entity.TransactionType;
import com.general.surgerycenter.inventory.repository.InventoryRepository;
import com.general.surgerycenter.item.entity.*;
import com.general.surgerycenter.item.exception.*;
import com.general.surgerycenter.item.repository.ExportBatchDeductionRepository;
import com.general.surgerycenter.item.repository.ItemBatchRepository;
import com.general.surgerycenter.item.repository.ItemRepository;
import com.general.surgerycenter.item.request_dto.BatchDeductionRequestDTO;
import com.general.surgerycenter.item.request_dto.ExportInvoiceEquipmentRequestDTO;
import com.general.surgerycenter.item.request_dto.ExportInvoiceItemRequestDTO;
import com.general.surgerycenter.item.response_dto.*;
import com.general.surgerycenter.item.service.item_batch_service.ItemBatchService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * ✨ FIX #9: Processor مشترك بين ExportInvoiceServiceImpl و FreeSaleServiceImpl.
 *
 * يجمّع المنطق المكرر الذي كان منسوخاً حرفياً في الخدمتين:
 *   - processBatchDeductionsUsingSelection / processSelectedBatchDeductions
 *   - buildItemsAndEquipment
 *   - recalculateTotal
 *   - reverseDeductionsForUpdate
 *   - mapToResponseDTO + mapItem + mapEquip
 *
 * كل method بتقبل InventoryTypeConfig لتحديد referenceType المناسب
 * (EXPORT_INVOICE vs FREE_SALE، وهكذا).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class InvoiceDeductionProcessor {

    private final ItemBatchService itemBatchService;
    private final ItemBatchRepository itemBatchRepository;
    private final ItemRepository itemRepository;
    private final EquipmentRepository equipmentRepository;
    private final ExportBatchDeductionRepository exportBatchDeductionRepository;
    private final InventoryRepository inventoryRepository;
    private final Clock clock;

    /** تكوين الـ referenceType حسب نوع الفاتورة */
    public record InvoiceTypeConfig(
            InventoryReferenceType outType,
            InventoryReferenceType reverseType
    ) {
        public static final InvoiceTypeConfig EXPORT = new InvoiceTypeConfig(
                InventoryReferenceType.EXPORT_INVOICE,
                InventoryReferenceType.EXPORT_INVOICE_REVERSE
        );
        public static final InvoiceTypeConfig FREE_SALE = new InvoiceTypeConfig(
                InventoryReferenceType.FREE_SALE,
                InventoryReferenceType.FREE_SALE_REVERSE
        );
    }

    // ═══════════════════════════════════════════════════════════════
    //  1. خصم الدفعات باستخدام اختيار المستخدم
    // ═══════════════════════════════════════════════════════════════
    public void processBatchDeductionsUsingSelection(
            ExportInvoice invoice,
            List<ExportInvoiceItemRequestDTO> itemDtos,
            InvoiceTypeConfig config) {

        Map<Integer, List<BatchDeductionRequestDTO>> bdByItemId = new HashMap<>();
        for (ExportInvoiceItemRequestDTO itemDto : itemDtos) {
            bdByItemId.put(itemDto.getItemId(), itemDto.getBatchDeductions());
        }

        for (ExportInvoiceItem invoiceItem : invoice.getItems()) {
            Integer itemId = invoiceItem.getItem().getItemId();
            List<BatchDeductionRequestDTO> selectedBatches = bdByItemId.get(itemId);

            if (selectedBatches == null || selectedBatches.isEmpty()) {
                throw new IllegalArgumentException(
                        "لم يتم تحديد دفعات للصنف: " + invoiceItem.getItem().getItemName());
            }

            processSelectedBatchDeductions(invoiceItem, selectedBatches, config);
        }
    }

    public void processSelectedBatchDeductions(
            ExportInvoiceItem invoiceItem,
            List<BatchDeductionRequestDTO> selectedBatches,
            InvoiceTypeConfig config) {

        Set<Integer> batchIds = new HashSet<>();
        for (BatchDeductionRequestDTO bd : selectedBatches) {
            if (!batchIds.add(bd.getBatchId())) {
                throw new IllegalArgumentException("الدفعة " + bd.getBatchId() + " مكررة لنفس الصنف");
            }
        }

        BigDecimal totalInput = selectedBatches.stream()
                .map(BatchDeductionRequestDTO::getQuantityFromBatch)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (totalInput.compareTo(invoiceItem.getQuantity()) != 0) {
            throw new IllegalArgumentException(String.format(
                    "مجموع كميات الدفعات (%s) لا يطابق كمية الصنف (%s) للصنف: %s",
                    totalInput, invoiceItem.getQuantity(), invoiceItem.getItem().getItemName()));
        }

        for (BatchDeductionRequestDTO bd : selectedBatches) {
            ItemBatch batch = itemBatchRepository.findById(bd.getBatchId())
                    .orElseThrow(() -> new ResourceNotFoundException("الدفعة غير موجودة: " + bd.getBatchId()));

            if (!batch.getItem().getItemId().equals(invoiceItem.getItem().getItemId())) {
                throw new IllegalArgumentException(String.format(
                        "الدفعة %s لا تنتمي للصنف %s",
                        batch.getBatchNumber(), invoiceItem.getItem().getItemName()));
            }

            BigDecimal qty = bd.getQuantityFromBatch();
            if (qty == null || qty.compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalArgumentException("الكمية يجب أن تكون أكبر من صفر للدفعة " + batch.getBatchNumber());
            }
            if (qty.compareTo(batch.getQuantity()) > 0) {
                throw new InsufficientStockException(String.format(
                        "الكمية المتاحة من الدفعة %s هي %s فقط", batch.getBatchNumber(), batch.getQuantity()));
            }
            if (batch.getExpiryDate() != null && batch.getExpiryDate().isBefore(LocalDate.now(clock))) {
                throw new ExpiredBatchException("الدفعة " + batch.getBatchNumber() + " منتهية الصلاحية");
            }
            if (invoiceItem.getUnitPrice().compareTo(batch.getMinSalePrice()) < 0) {
                throw new PriceBelowMinSaleException(String.format(
                        "سعر البيع [%s] أقل من أدنى سعر للدفعة [%s] وهو [%s]",
                        invoiceItem.getUnitPrice(), batch.getBatchNumber(), batch.getMinSalePrice()));
            }

            itemBatchService.deductQuantity(batch.getBatchId(), qty);

            BigDecimal unitCostSnapshot = batch.getPurchasePrice();
            BigDecimal capitalUsed = unitCostSnapshot.multiply(qty);
            BigDecimal profit = invoiceItem.getUnitPrice().subtract(unitCostSnapshot).multiply(qty);

            exportBatchDeductionRepository.save(ExportBatchDeduction.builder()
                    .invoiceItem(invoiceItem)
                    .batch(batch)
                    .quantityDeducted(qty)
                    .unitCostSnapshot(unitCostSnapshot)
                    .capitalUsed(capitalUsed)
                    .profit(profit)
                    .status(DeductionStatus.ACTIVE)
                    .build());

            inventoryRepository.save(Inventory.builder()
                    .batch(batch)
                    .quantity(qty)
                    .unitCostSnapshot(batch.getPurchasePrice())
                    .transactionDate(invoiceItem.getExportInvoice().getExportDate())
                    .transactionType(TransactionType.OUT)
                    .referenceType(config.outType())
                    .referenceId(invoiceItem.getExportInvoice().getInvoiceId())
                    .createdBy(invoiceItem.getExportInvoice().getCreatedBy())
                    .build());
        }
    }

    // ═══════════════════════════════════════════════════════════════
    //  2. بناء البنود والمعدات (مع منع التكرار)
    // ═══════════════════════════════════════════════════════════════
    public void buildItemsAndEquipment(ExportInvoice invoice,
                                       List<ExportInvoiceItemRequestDTO> itemDtos,
                                       List<ExportInvoiceEquipmentRequestDTO> equipDtos) {
        Set<Integer> seenItemIds = new HashSet<>();
        for (ExportInvoiceItemRequestDTO itemDto : itemDtos) {
            if (!seenItemIds.add(itemDto.getItemId())) {
                throw new IllegalArgumentException("الصنف مكرر في نفس الفاتورة (itemId=" + itemDto.getItemId() + ")");
            }

            Item item = itemRepository.findById(itemDto.getItemId())
                    .orElseThrow(() -> new ItemNotFoundException("الصنف غير موجود: " + itemDto.getItemId()));

            BigDecimal quantity = itemDto.getBatchDeductions().stream()
                    .map(BatchDeductionRequestDTO::getQuantityFromBatch)
                    .filter(Objects::nonNull)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            invoice.getItems().add(ExportInvoiceItem.builder()
                    .exportInvoice(invoice)
                    .item(item)
                    .quantity(quantity)
                    .unitPrice(itemDto.getUnitPrice())
                    .subtotal(itemDto.getUnitPrice().multiply(quantity))
                    .build());
        }

        Set<Integer> seenEquipmentIds = new HashSet<>();
        if (equipDtos != null && !equipDtos.isEmpty()) {
            for (ExportInvoiceEquipmentRequestDTO eqDto : equipDtos) {
                if (!seenEquipmentIds.add(eqDto.getEquipmentId())) {
                    throw new IllegalArgumentException(
                            "المعدة مكررة في نفس الفاتورة (equipmentId=" + eqDto.getEquipmentId() + ")");
                }

                Equipment equipment = equipmentRepository.findById(eqDto.getEquipmentId())
                        .orElseThrow(() -> new IllegalArgumentException("المعدة غير موجودة: " + eqDto.getEquipmentId()));

                BigDecimal feeSnapshot = equipment.getPricePerMinute() != null
                        ? equipment.getPricePerMinute() : BigDecimal.ZERO;
                BigDecimal totalFee = feeSnapshot.multiply(BigDecimal.valueOf(eqDto.getMinutesUsed()));

                invoice.getEquipmentUsages().add(ExportInvoiceEquipment.builder()
                        .exportInvoice(invoice)
                        .equipment(equipment)
                        .feeSnapshot(feeSnapshot)
                        .minutesUsed(eqDto.getMinutesUsed())
                        .totalFee(totalFee)
                        .build());
            }
        }
    }

    // ═══════════════════════════════════════════════════════════════
    //  3. إعادة حساب الإجمالي
    // ═══════════════════════════════════════════════════════════════
    public void recalculateTotal(ExportInvoice invoice) {
        BigDecimal itemsTotal = invoice.getItems().stream()
                .map(ExportInvoiceItem::getSubtotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal equipTotal = invoice.getEquipmentUsages().stream()
                .map(ExportInvoiceEquipment::getTotalFee)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        invoice.setTotalAmount(itemsTotal.add(equipTotal));
    }

    // ═══════════════════════════════════════════════════════════════
    //  4. عكس الاستقطاعات (للتعديل)
    // ═══════════════════════════════════════════════════════════════
    public void reverseDeductionsForUpdate(ExportInvoice invoice, InvoiceTypeConfig config) {
        LocalDate today = LocalDate.now(clock);
        String note = "تعديل فاتورة رقم: " + invoice.getInvoiceId();

        for (ExportInvoiceItem item : invoice.getItems()) {
            if (item.getDeductions() == null) continue;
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
                            .referenceType(config.reverseType())
                            .referenceId(invoice.getInvoiceId())
                            .createdBy(invoice.getCreatedBy())
                            .notes(note)
                            .build());

                    deduction.setStatus(DeductionStatus.REVERSED);
                }
            }
        }
    }

    // ═══════════════════════════════════════════════════════════════
    //  5. Mapper مشترك
    // ═══════════════════════════════════════════════════════════════
    public ExportInvoiceResponseDTO mapToResponseDTO(ExportInvoice invoice) {
        var surgery = invoice.getSurgery();

        List<ExportInvoiceItemResponseDTO> itemDTOs = invoice.getItems() != null
                ? invoice.getItems().stream().map(this::mapItem).collect(Collectors.toList())
                : new ArrayList<>();

        List<ExportInvoiceEquipmentResponseDTO> equipDTOs = invoice.getEquipmentUsages() != null
                ? invoice.getEquipmentUsages().stream().map(this::mapEquip).collect(Collectors.toList())
                : new ArrayList<>();

        BigDecimal itemsSub = itemDTOs.stream()
                .map(i -> i.getSubtotal() != null ? i.getSubtotal() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal equipSub = equipDTOs.stream()
                .map(e -> e.getTotalFee() != null ? e.getTotalFee() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return ExportInvoiceResponseDTO.builder()
                .invoiceId(invoice.getInvoiceId())
                .exportDate(invoice.getExportDate())
                .surgeryId(surgery != null ? surgery.getSurgeryId() : null)
                .patientFullName(surgery != null && surgery.getPatient() != null ? surgery.getPatient().getPatientFullName() : null)
                .doctorFullName(surgery != null && surgery.getDoctor() != null ? surgery.getDoctor().getDoctorFullName() : null)
                .surgeryType(surgery != null && surgery.getSurgeryType() != null ? surgery.getSurgeryType().getSurgeryTypeName() : null)
                .roomNumber(surgery != null && surgery.getOperationRoom() != null ? surgery.getOperationRoom().getRoomNumber() : null)
                .invoiceType(invoice.getInvoiceType() != null ? invoice.getInvoiceType().name() : "SURGERY")
                .customerId(invoice.getCustomer() != null ? invoice.getCustomer().getCustomerId() : null)
                .customerName(invoice.getCustomerName())
                .customerPhone(invoice.getCustomerPhone())
                .customerNationalId(invoice.getCustomer() != null ? invoice.getCustomer().getNationalId() : null)
                .totalAmount(invoice.getTotalAmount())
                .createdByUsername(invoice.getCreatedBy() != null ? invoice.getCreatedBy().getUsername() : null)
                .deleted(invoice.getDeleted())
                .items(itemDTOs)
                .equipmentUsages(equipDTOs)
                .itemsSubtotal(itemsSub)
                .equipmentSubtotal(equipSub)
                .itemsCount(itemDTOs.size())
                .equipmentCount(equipDTOs.size())
                .build();
    }

    private ExportInvoiceItemResponseDTO mapItem(ExportInvoiceItem item) {
        List<ExportBatchDeductionResponseDTO> dedDTOs = item.getDeductions() != null
                ? item.getDeductions().stream()
                .map(d -> ExportBatchDeductionResponseDTO.builder()
                        .deductionId(d.getDeductionId())
                        .batchId(d.getBatch() != null ? d.getBatch().getBatchId() : null)
                        .batchNumber(d.getBatch() != null ? d.getBatch().getBatchNumber() : null)
                        .quantityDeducted(d.getQuantityDeducted())
                        .unitCostSnapshot(d.getUnitCostSnapshot())
                        .capitalUsed(d.getCapitalUsed())
                        .profit(d.getProfit())
                        .status(d.getStatus())
                        .build())
                .collect(Collectors.toList())
                : new ArrayList<>();

        return ExportInvoiceItemResponseDTO.builder()
                .invoiceItemId(item.getInvoiceItemId())
                .itemId(item.getItem() != null ? item.getItem().getItemId() : null)
                .itemName(item.getItem() != null ? item.getItem().getItemName() : null)
                .quantity(item.getQuantity())
                .unitPrice(item.getUnitPrice())
                .subtotal(item.getSubtotal())
                .deductions(dedDTOs)
                .build();
    }

    private ExportInvoiceEquipmentResponseDTO mapEquip(ExportInvoiceEquipment u) {
        return ExportInvoiceEquipmentResponseDTO.builder()
                .usageId(u.getUsageId())
                .equipmentId(u.getEquipment() != null ? u.getEquipment().getEquipmentId() : null)
                .equipmentName(u.getEquipment() != null ? u.getEquipment().getEquipmentName() : null)
                .feeSnapshot(u.getFeeSnapshot())
                .minutesUsed(u.getMinutesUsed())
                .totalFee(u.getTotalFee())
                .build();
    }
}
