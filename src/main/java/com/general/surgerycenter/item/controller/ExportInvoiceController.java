package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.item.request_dto.ExportInvoiceRequestDTO;
import com.general.surgerycenter.item.response_dto.AvailableSurgeryForDispenseDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceResponseDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceSummaryDTO;
import com.general.surgerycenter.item.service.export_invoice_service.ExportInvoiceService;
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

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/export-invoices")
@RequiredArgsConstructor
public class ExportInvoiceController {

    private final ExportInvoiceService exportInvoiceService;
    private final SecurityUtils securityUtils;

    /**
     * ✨ معدّل: يدعم includeHidden لعرض المخفية
     */
    @GetMapping("/available-surgeries")
    public ResponseEntity<List<AvailableSurgeryForDispenseDTO>> getAvailableSurgeries(
            @RequestParam(required = false, defaultValue = "false") Boolean includeHidden) {
        return ResponseEntity.ok(exportInvoiceService.getAvailableSurgeriesForDispense(includeHidden));
    }

    /**
     * ✨ جديد: إخفاء عملية من شاشة الصرف
     */
    @PatchMapping("/available-surgeries/{surgeryId}/hide")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<Void> hideSurgeryFromDispense(@PathVariable Integer surgeryId) {
        exportInvoiceService.hideSurgeryFromDispense(surgeryId);
        return ResponseEntity.noContent().build();
    }

    /**
     * ✨ جديد: إظهار عملية مخفية
     */
    @PatchMapping("/available-surgeries/{surgeryId}/show")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<Void> showSurgeryInDispense(@PathVariable Integer surgeryId) {
        exportInvoiceService.showSurgeryInDispense(surgeryId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/create")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<ExportInvoiceResponseDTO> createDispenseInvoice(
            @Valid @RequestBody ExportInvoiceRequestDTO dto) {
        Integer currentUserId = securityUtils.getCurrentUserId();
        ExportInvoiceResponseDTO created = exportInvoiceService.createDispenseInvoice(dto, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/update/{invoiceId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<ExportInvoiceResponseDTO> updateDispenseInvoice(
            @PathVariable Integer invoiceId,
            @Valid @RequestBody ExportInvoiceRequestDTO dto) {
        Integer currentUserId = securityUtils.getCurrentUserId();
        ExportInvoiceResponseDTO updated = exportInvoiceService.updateDispenseInvoice(
                invoiceId, dto, currentUserId);
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/process-deductions/{invoiceItemId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<String> processBatchDeductions(@PathVariable Integer invoiceItemId) {
        exportInvoiceService.processBatchDeductions(invoiceItemId);
        return ResponseEntity.ok("تم خصم الكميات وتحديث حركة المخزن بنجاح");
    }

    @PostMapping("/reverse/{invoiceId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<String> reverseDispenseInvoice(@PathVariable Integer invoiceId) {
        exportInvoiceService.reverseDispenseInvoice(invoiceId);
        return ResponseEntity.ok("تم إلغاء فاتورة الصرف وإعادة الكميات للمخزن بنجاح");
    }

    @PatchMapping("/restore/{invoiceId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<String> restoreDispenseInvoice(@PathVariable Integer invoiceId) {
        exportInvoiceService.restoreDispenseInvoice(invoiceId);
        return ResponseEntity.ok("تم استعادة فاتورة الصرف بنجاح");
    }

    @DeleteMapping("/permanent/{invoiceId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER')")
    public ResponseEntity<String> permanentDeleteInvoice(@PathVariable Integer invoiceId) {
        exportInvoiceService.permanentDeleteInvoice(invoiceId);
        return ResponseEntity.ok("تم حذف فاتورة الصرف نهائياً");
    }

    @GetMapping("/get-by-id/{invoiceId}")
    public ResponseEntity<ExportInvoiceResponseDTO> getInvoiceById(@PathVariable Integer invoiceId) {
        return ResponseEntity.ok(exportInvoiceService.getInvoiceById(invoiceId));
    }

    @GetMapping("/search")
    public ResponseEntity<Page<ExportInvoiceResponseDTO>> searchInvoices(
            @RequestParam(required = false) Integer invoiceId,
            @RequestParam(required = false) Integer surgeryId,
            @RequestParam(required = false) String patientFullName,
            @RequestParam(required = false) String doctorFullName,
            @RequestParam(required = false) String surgeryType,
            @RequestParam(required = false) String roomNumber,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate surgeryDateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate surgeryDateTo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate exportDateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate exportDateTo,
            @RequestParam(required = false, defaultValue = "false") Boolean showDeleted,
            @PageableDefault(size = 20) Pageable pageable) {

        Page<ExportInvoiceResponseDTO> results = exportInvoiceService.searchInvoices(
                invoiceId, surgeryId, patientFullName, doctorFullName, surgeryType, roomNumber,
                surgeryDateFrom, surgeryDateTo,
                exportDateFrom, exportDateTo, showDeleted, pageable);
        return ResponseEntity.ok(results);
    }

    @GetMapping("/search/summary")
    public ResponseEntity<Page<ExportInvoiceSummaryDTO>> searchSummary(
            @RequestParam(required = false) Integer invoiceId,
            @RequestParam(required = false) Integer surgeryId,
            @RequestParam(required = false) String patientFullName,
            @RequestParam(required = false) String doctorFullName,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate exportDateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate exportDateTo,
            @RequestParam(defaultValue = "false") Boolean showDeleted,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(exportInvoiceService.searchSummary(
                invoiceId, surgeryId, patientFullName, doctorFullName,
                exportDateFrom, exportDateTo, showDeleted, pageable));
    }
}