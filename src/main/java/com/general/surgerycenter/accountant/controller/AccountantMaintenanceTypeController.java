package com.general.surgerycenter.accountant.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.maintenance.dto.*;
import com.general.surgerycenter.maintenance.service.MaintenanceTypeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Accountant - Maintenance Types", description = "أنواع الصيانات")
@RestController
@RequestMapping("/api/accountant/maintenance/types")
@PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT')")
@RequiredArgsConstructor
public class AccountantMaintenanceTypeController {

    private final MaintenanceTypeService typeService;

    @Operation(summary = "قائمة أنواع الصيانة")
    @GetMapping
    public ResponseEntity<List<MaintenanceTypeResponseDTO>> list(
            @RequestParam(defaultValue = "true") boolean onlyActive) {
        return ResponseEntity.ok(typeService.listAll(onlyActive));
    }

    @Operation(summary = "إضافة نوع صيانة جديد")
    @PostMapping
    @Auditable(action = AuditAction.CREATE, entityType = "MaintenanceType",
            description = "إضافة نوع صيانة جديد")
    public ResponseEntity<MaintenanceTypeResponseDTO> create(
            @Valid @RequestBody MaintenanceTypeRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(typeService.create(dto));
    }

    @Operation(summary = "تعديل نوع صيانة")
    @PutMapping("/{id}")
    @Auditable(action = AuditAction.UPDATE, entityType = "MaintenanceType",
            description = "تعديل نوع صيانة", idParam = "id")
    public ResponseEntity<MaintenanceTypeResponseDTO> update(
            @PathVariable Integer id,
            @Valid @RequestBody MaintenanceTypeRequestDTO dto) {
        return ResponseEntity.ok(typeService.update(id, dto));
    }

    @Operation(summary = "حذف نوع صيانة")
    @DeleteMapping("/{id}")
    @Auditable(action = AuditAction.DELETE, entityType = "MaintenanceType",
            description = "حذف نوع صيانة", idParam = "id")
    public ResponseEntity<Void> delete(@PathVariable Integer id) {
        typeService.delete(id);
        return ResponseEntity.noContent().build();
    }
}