package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.config.SecurityUtils;
import com.general.surgerycenter.item.request_dto.FreeSaleRequestDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceResponseDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceSummaryDTO;
import com.general.surgerycenter.item.service.export_invoice_service.ExportInvoiceService;
import com.general.surgerycenter.item.service.free_sale_service.FreeSaleService;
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

import java.time.LocalDate;

@RestController
@RequestMapping("/api/free-sales")
@RequiredArgsConstructor
public class FreeSaleController {

    private final FreeSaleService freeSaleService;
    private final SecurityUtils securityUtils;
    private final ExportInvoiceService exportInvoiceService;

    @PostMapping("/create")
    @Auditable(action = AuditAction.CREATE, entityType = "FreeSaleInvoice",
            description = "إنشاء فاتورة بيع حر")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<ExportInvoiceResponseDTO> create(
            @Valid @RequestBody FreeSaleRequestDTO dto) {
        Integer userId = securityUtils.getCurrentUserId();
        ExportInvoiceResponseDTO created = freeSaleService.createFreeSale(dto, userId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/update/{invoiceId}")
    @Auditable(action = AuditAction.UPDATE, entityType = "FreeSaleInvoice",
            description = "تعديل فاتورة بيع حر", idParam = "invoiceId")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<ExportInvoiceResponseDTO> update(
            @PathVariable Integer invoiceId,
            @Valid @RequestBody FreeSaleRequestDTO dto) {
        Integer userId = securityUtils.getCurrentUserId();
        ExportInvoiceResponseDTO updated = freeSaleService.updateFreeSale(invoiceId, dto, userId);
        return ResponseEntity.ok(updated);
    }

    @GetMapping("/search")
    public ResponseEntity<Page<ExportInvoiceResponseDTO>> search(
            @RequestParam(required = false) Integer invoiceId,
            @RequestParam(required = false) String customerName,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate exportDateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate exportDateTo,
            @RequestParam(required = false, defaultValue = "false") Boolean showDeleted,
            @PageableDefault(size = 15) Pageable pageable) {

        return ResponseEntity.ok(freeSaleService.searchFreeSales(
                invoiceId, customerName, exportDateFrom, exportDateTo, showDeleted, pageable));
    }

    @GetMapping("/get-by-id/{id}")
    public ResponseEntity<ExportInvoiceResponseDTO> getById(@PathVariable Integer id) {
        return ResponseEntity.ok(freeSaleService.getById(id));
    }

    @PostMapping("/reverse/{id}")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "FreeSaleInvoice",
            description = "إلغاء فاتورة بيع حر", idParam = "id")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<String> reverse(@PathVariable Integer id) {
        freeSaleService.reverseFreeSale(id);
        return ResponseEntity.ok("تم إلغاء فاتورة البيع الحر وإرجاع الكميات للمخزون");
    }

    @PatchMapping("/restore/{id}")
    @Auditable(action = AuditAction.RESTORE, entityType = "FreeSaleInvoice",
            description = "استعادة فاتورة بيع حر ملغاة", idParam = "id")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<String> restore(@PathVariable Integer id) {
        freeSaleService.restoreFreeSale(id);
        return ResponseEntity.ok("تم استعادة فاتورة البيع الحر بنجاح");
    }

    @DeleteMapping("/permanent/{id}")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "FreeSaleInvoice",
            description = "حذف نهائي لفاتورة بيع حر", idParam = "id")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<String> permanentDelete(@PathVariable Integer id) {
        freeSaleService.permanentDeleteFreeSale(id);
        return ResponseEntity.ok("تم حذف فاتورة البيع الحر نهائياً");
    }

    @GetMapping("/search/summary")
    public ResponseEntity<Page<ExportInvoiceSummaryDTO>> searchSummary(
            @RequestParam(required = false) Integer invoiceId,
            @RequestParam(required = false) String customerName,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate exportDateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate exportDateTo,
            @RequestParam(defaultValue = "false") Boolean showDeleted,
            @PageableDefault(size = 15) Pageable pageable) {
        return ResponseEntity.ok(exportInvoiceService.searchFreeSaleSummary(
                invoiceId, customerName,
                exportDateFrom, exportDateTo, showDeleted, pageable));
    }
}