package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.item.request_dto.PurchaseInvoiceRequestDTO;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceResponseDTO;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceSummaryDTO;
import com.general.surgerycenter.item.service.purchase_invoice_service.PurchaseInvoiceService;
import com.general.surgerycenter.config.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/purchase-invoices")
@RequiredArgsConstructor
public class PurchaseInvoiceController {

    private final PurchaseInvoiceService purchaseInvoiceService;
    private final SecurityUtils securityUtils;

    @PostMapping("/create")
    @Auditable(action = AuditAction.CREATE, entityType = "PurchaseInvoice",
            description = "إنشاء فاتورة شراء")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<PurchaseInvoiceResponseDTO> createInvoice(
            @Valid @RequestBody PurchaseInvoiceRequestDTO dto) {
        Integer currentUserId = securityUtils.getCurrentUserId();
        PurchaseInvoiceResponseDTO created = purchaseInvoiceService.createInvoiceWithItems(dto, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/update/{purchaseId}")
    @Auditable(action = AuditAction.UPDATE, entityType = "PurchaseInvoice",
            description = "تعديل فاتورة شراء", idParam = "purchaseId")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<PurchaseInvoiceResponseDTO> updateInvoice(
            @PathVariable Integer purchaseId,
            @Valid @RequestBody PurchaseInvoiceRequestDTO dto) {
        Integer currentUserId = securityUtils.getCurrentUserId();
        PurchaseInvoiceResponseDTO updated = purchaseInvoiceService.updateInvoice(
                purchaseId, dto, currentUserId);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{purchaseId}")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "PurchaseInvoice",
            description = "إلغاء فاتورة شراء", idParam = "purchaseId")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<String> cancelInvoice(@PathVariable Integer purchaseId) {
        purchaseInvoiceService.cancelInvoice(purchaseId);
        return ResponseEntity.ok("تم إلغاء فاتورة الشراء بنجاح | Purchase invoice cancelled successfully");
    }

    @PatchMapping("/{purchaseId}")
    @Auditable(action = AuditAction.RESTORE, entityType = "PurchaseInvoice",
            description = "استعادة فاتورة شراء ملغاة", idParam = "purchaseId")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<String> restoreInvoice(@PathVariable Integer purchaseId) {
        purchaseInvoiceService.restoreInvoice(purchaseId);
        return ResponseEntity.ok("تم استعادة الفاتورة بنجاح | Invoice restored successfully");
    }

    @DeleteMapping("/{purchaseId}/permanent")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "PurchaseInvoice",
            description = "حذف نهائي لفاتورة شراء", idParam = "purchaseId")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<String> permanentDelete(@PathVariable Integer purchaseId) {
        purchaseInvoiceService.permanentDelete(purchaseId);
        return ResponseEntity.ok("تم حذف الفاتورة نهائياً | Invoice permanently deleted");
    }

    @GetMapping("/{purchaseId}")
    public ResponseEntity<PurchaseInvoiceResponseDTO> getInvoiceById(@PathVariable Integer purchaseId) {
        return ResponseEntity.ok(purchaseInvoiceService.getInvoiceById(purchaseId));
    }

    @GetMapping("/search")
    public ResponseEntity<Page<PurchaseInvoiceResponseDTO>> searchInvoices(
            @RequestParam(required = false) String supplier,
            @RequestParam(required = false) String supplierInvoiceNumber,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @RequestParam(required = false) BigDecimal minTotal,
            @RequestParam(required = false) BigDecimal maxTotal,
            @RequestParam(required = false) Integer itemId,
            @RequestParam(required = false) Boolean deleted,
            @RequestParam(required = false) String createdBy,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(purchaseInvoiceService.searchInvoices(
                supplier, supplierInvoiceNumber, dateFrom, dateTo, minTotal, maxTotal, itemId, deleted, createdBy, pageable));
    }

    @GetMapping("/search/summary")
    public ResponseEntity<Page<PurchaseInvoiceSummaryDTO>> searchSummary(
            @RequestParam(required = false) String supplier,
            @RequestParam(required = false) String supplierInvoiceNumber,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @RequestParam(required = false) BigDecimal minTotal,
            @RequestParam(required = false) BigDecimal maxTotal,
            @RequestParam(required = false) Integer itemId,
            @RequestParam(required = false) Boolean deleted,
            @RequestParam(required = false) String createdBy,
            @PageableDefault(size = 15) Pageable pageable) {
        return ResponseEntity.ok(purchaseInvoiceService.searchSummaries(
                supplier, supplierInvoiceNumber,
                dateFrom, dateTo,
                minTotal, maxTotal,
                itemId, deleted,
                createdBy,
                pageable));
    }
}