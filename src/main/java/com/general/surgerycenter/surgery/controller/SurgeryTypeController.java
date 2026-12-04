package com.general.surgerycenter.surgery.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.surgery.dto.SurgeryTypeRequestDTO;
import com.general.surgerycenter.surgery.dto.SurgeryTypeResponseDTO;
import com.general.surgerycenter.surgery.service.SurgeryTypeService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/surgery-types")
public class SurgeryTypeController {

    @Autowired
    private SurgeryTypeService surgeryTypeService;

    // ═══════════════════════════════════════════════════════════
    //  ✍️ عمليات الكتابة — ADMIN فقط
    // ═══════════════════════════════════════════════════════════

    @PostMapping("/save")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.CREATE, entityType = "SurgeryType",
            description = "إضافة نوع عملية جديد")
    public ResponseEntity<SurgeryTypeResponseDTO> createSurgeryType(
            @Valid @RequestBody SurgeryTypeRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(surgeryTypeService.createSurgeryType(dto));
    }

    @PutMapping("/update/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.UPDATE, entityType = "SurgeryType",
            description = "تعديل نوع عملية", idParam = "id")
    public ResponseEntity<SurgeryTypeResponseDTO> updateSurgeryType(
            @PathVariable Integer id,
            @Valid @RequestBody SurgeryTypeRequestDTO dto) {
        return ResponseEntity.ok(surgeryTypeService.updateSurgeryType(id, dto));
    }

    @DeleteMapping("/delete/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "SurgeryType",
            description = "تعطيل نوع عملية", idParam = "id")
    public ResponseEntity<Void> deleteSurgeryType(@PathVariable Integer id) {
        surgeryTypeService.deleteSurgeryType(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/toggle-status/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.UPDATE, entityType = "SurgeryType",
            description = "تفعيل/تعطيل نوع عملية", idParam = "id")
    public ResponseEntity<SurgeryTypeResponseDTO> toggleSurgeryTypeStatus(@PathVariable Integer id) {
        return ResponseEntity.ok(surgeryTypeService.toggleSurgeryTypeStatus(id));
    }

    @DeleteMapping("/hard-delete/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "SurgeryType",
            description = "حذف نهائي لنوع عملية", idParam = "id")
    public ResponseEntity<Void> hardDeleteSurgeryType(@PathVariable Integer id) {
        surgeryTypeService.hardDeleteSurgeryType(id);
        return ResponseEntity.noContent().build();
    }

    // ═══════════════════════════════════════════════════════════
    //  📖 عمليات القراءة
    // ═══════════════════════════════════════════════════════════

    @GetMapping("/get-all")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<SurgeryTypeResponseDTO>> getAllSurgeryTypes() {
        return ResponseEntity.ok(surgeryTypeService.getAllSurgeryTypes());
    }

    @GetMapping("/get-by-id")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<SurgeryTypeResponseDTO> getSurgeryTypeById(@RequestParam Integer id) {
        return ResponseEntity.ok(surgeryTypeService.getSurgeryTypeById(id));
    }

    @GetMapping("/by-specialization")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<SurgeryTypeResponseDTO>> getActiveBySpecialization(
            @RequestParam Integer specializationId) {
        return ResponseEntity.ok(
                surgeryTypeService.getActiveSurgeryTypesBySpecialization(specializationId));
    }

    @GetMapping("/anesthesia-types")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<SurgeryTypeResponseDTO>> getAnesthesiaTypes() {
        return ResponseEntity.ok(surgeryTypeService.getAnesthesiaTypes());
    }

    // ✨ جديد — أنواع العمليات الجراحية فقط (يستبعد تخصص "تخدير")
    @Operation(summary = "أنواع العمليات الجراحية (بدون تخدير)")
    @GetMapping("/surgical-types")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<SurgeryTypeResponseDTO>> getSurgicalTypes() {
        return ResponseEntity.ok(surgeryTypeService.getSurgicalTypes());
    }
}