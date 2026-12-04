package com.general.surgerycenter.accountant.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.maintenance.dto.*;
import com.general.surgerycenter.maintenance.service.MaintenanceService;
import com.general.surgerycenter.room.entity.Room;
import com.general.surgerycenter.room.service.RoomService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@Tag(name = "Accountant - Maintenance", description = "صيانات الغرف والأمور العامة")
@RestController
@RequestMapping("/api/accountant/maintenance")
@PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT')")
@RequiredArgsConstructor
public class AccountantMaintenanceController {

    private final MaintenanceService maintenanceService;
    private final RoomService roomService;

    @Operation(summary = "قائمة سجلات الصيانة (Paginated)")
    @GetMapping
    public ResponseEntity<Page<MaintenanceResponseDTO>> list(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) Integer roomId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "maintenanceDate")
                        .and(Sort.by(Sort.Direction.DESC, "id")));

        return ResponseEntity.ok(
                maintenanceService.list(from, to, type, roomId, pageable));
    }

    @Operation(summary = "ملخص الصيانات")
    @GetMapping("/summary")
    public ResponseEntity<MaintenanceSummaryDTO> summary(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(maintenanceService.getSummary(from, to));
    }

    @Operation(summary = "جلب سجل صيانة واحد")
    @GetMapping("/{id}")
    public ResponseEntity<MaintenanceResponseDTO> getOne(@PathVariable Integer id) {
        return ResponseEntity.ok(maintenanceService.getById(id));
    }

    @Operation(summary = "إضافة سجل صيانة")
    @PostMapping
    @Auditable(action = AuditAction.CREATE, entityType = "Maintenance",
            description = "إضافة سجل صيانة")
    public ResponseEntity<MaintenanceResponseDTO> create(
            @Valid @RequestBody MaintenanceRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(maintenanceService.create(dto));
    }

    @Operation(summary = "تعديل سجل صيانة")
    @PutMapping("/{id}")
    @Auditable(action = AuditAction.UPDATE, entityType = "Maintenance",
            description = "تعديل سجل صيانة", idParam = "id")
    public ResponseEntity<MaintenanceResponseDTO> update(
            @PathVariable Integer id,
            @Valid @RequestBody MaintenanceRequestDTO dto) {
        return ResponseEntity.ok(maintenanceService.update(id, dto));
    }

    @Operation(summary = "حذف سجل صيانة")
    @DeleteMapping("/{id}")
    @Auditable(action = AuditAction.DELETE, entityType = "Maintenance",
            description = "حذف سجل صيانة", idParam = "id")
    public ResponseEntity<Void> delete(@PathVariable Integer id) {
        maintenanceService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/rooms")
    public ResponseEntity<List<Room>> getAllRooms() {
        return ResponseEntity.ok(roomService.getAllRooms(Pageable.unpaged()).getContent());
    }
}