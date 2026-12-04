package com.general.surgerycenter.doctor.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.doctor.dto.SpecializationDTO;
import com.general.surgerycenter.doctor.entity.Specialization;
import com.general.surgerycenter.doctor.service.SpecializationService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/specializations")
public class SpecializationController {

    @Autowired
    private SpecializationService specializationService;

    // ─── قراءة: ADMIN + RECEPTIONIST ───────────────────────────

    @GetMapping("/get-all")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<Page<Specialization>> getAllSpecializations(
            @PageableDefault(size = 50, sort = "id") Pageable pageable) {
        return ResponseEntity.ok(specializationService.getAllSpecializations(pageable));
    }

    @GetMapping("/active")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<Specialization>> getActiveSpecializations() {
        return ResponseEntity.ok(specializationService.getAllActiveSpecializations());
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<Page<Specialization>> searchSpecializations(
            @RequestParam(required = false) Integer id,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) Boolean isActive,
            @PageableDefault(size = 50, sort = "id") Pageable pageable) {
        return ResponseEntity.ok(
                specializationService.searchSpecializations(id, name, isActive, pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<Specialization> getSpecializationById(@PathVariable Integer id) {
        return ResponseEntity.ok(specializationService.getSpecializationById(id));
    }

    // ─── كتابة: ADMIN فقط ────────────────────────────────────

    @PostMapping("/save")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.CREATE, entityType = "Specialization",
            description = "إضافة تخصص جديد")
    public ResponseEntity<Specialization> createSpecialization(
            @Valid @RequestBody SpecializationDTO dto) {
        Specialization specialization = new Specialization();
        specialization.setName(dto.getName());
        specialization.setIsActive(dto.getIsActive() != null ? dto.getIsActive() : true);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(specializationService.addSpecialization(specialization));
    }

    @PutMapping("/update/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.UPDATE, entityType = "Specialization",
            description = "تعديل تخصص", idParam = "id")
    public ResponseEntity<Specialization> updateSpecialization(
            @PathVariable Integer id,
            @Valid @RequestBody SpecializationDTO dto) {
        Specialization specialization = new Specialization();
        specialization.setName(dto.getName());
        specialization.setIsActive(dto.getIsActive());
        return ResponseEntity.ok(specializationService.updateSpecialization(id, specialization));
    }

    @DeleteMapping("/delete/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "Specialization",
            description = "تعطيل تخصص", idParam = "id")
    public ResponseEntity<Map<String, Object>> deleteSpecialization(@PathVariable Integer id) {
        specializationService.deleteSpecialization(id);
        return ResponseEntity.ok(Map.of(
                "status", 200,
                "message", "تم تعطيل التخصص بنجاح",
                "specializationId", id
        ));
    }

    @PatchMapping("/toggle-status/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.UPDATE, entityType = "Specialization",
            description = "تفعيل/تعطيل تخصص", idParam = "id")
    public ResponseEntity<Specialization> toggleSpecializationStatus(@PathVariable Integer id) {
        return ResponseEntity.ok(specializationService.toggleSpecializationStatus(id));
    }

    @DeleteMapping("/hard-delete/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "Specialization",
            description = "حذف نهائي لتخصص", idParam = "id")
    public ResponseEntity<Map<String, Object>> hardDeleteSpecialization(@PathVariable Integer id) {
        specializationService.hardDeleteSpecialization(id);
        return ResponseEntity.ok(Map.of(
                "status", 200,
                "message", "تم الحذف النهائي للتخصص بنجاح",
                "specializationId", id
        ));
    }
}