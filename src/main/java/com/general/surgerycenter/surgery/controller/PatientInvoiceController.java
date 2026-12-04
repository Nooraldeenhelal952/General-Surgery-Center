package com.general.surgerycenter.surgery.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.surgery.dto.PatientInvoiceResponseDTO;
import com.general.surgerycenter.surgery.service.PatientInvoiceService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reception/patient-invoices")
@PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST', 'ACCOUNTANT')")
public class PatientInvoiceController {

    private final PatientInvoiceService patientInvoiceService;

    @Autowired
    public PatientInvoiceController(PatientInvoiceService patientInvoiceService) {
        this.patientInvoiceService = patientInvoiceService;
    }

    // ✅ الفاتورة النشطة للعملية
    @GetMapping("/{surgeryId}")
    public ResponseEntity<PatientInvoiceResponseDTO> getInvoiceBySurgeryId(@PathVariable Integer surgeryId) {
        return ResponseEntity.ok(patientInvoiceService.getInvoiceBySurgeryId(surgeryId));
    }

    // ✨ كل الفواتير (بما فيها الملغاة) — للتاريخ
    @GetMapping("/{surgeryId}/all")
    public ResponseEntity<List<PatientInvoiceResponseDTO>> getAllInvoicesForSurgery(
            @PathVariable Integer surgeryId) {
        return ResponseEntity.ok(patientInvoiceService.getAllInvoicesForSurgery(surgeryId));
    }

    // ✨ Soft delete
    @DeleteMapping("/{invoiceId}")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "PatientInvoice",
            description = "إلغاء فاتورة مريض", idParam = "invoiceId")
    public ResponseEntity<Void> softDeleteInvoice(@PathVariable Integer invoiceId) {
        patientInvoiceService.softDeleteInvoice(invoiceId);
        return ResponseEntity.noContent().build();
    }

    // ✨ Hard delete — ADMIN فقط
    @DeleteMapping("/{invoiceId}/permanent")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "PatientInvoice",
            description = "حذف نهائي لفاتورة مريض", idParam = "invoiceId")
    public ResponseEntity<Void> permanentDeleteInvoice(@PathVariable Integer invoiceId) {
        patientInvoiceService.permanentDeleteInvoice(invoiceId);
        return ResponseEntity.noContent().build();
    }
}