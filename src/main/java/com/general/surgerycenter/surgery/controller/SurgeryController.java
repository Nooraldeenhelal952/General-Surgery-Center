package com.general.surgerycenter.surgery.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.surgery.dto.*;
import com.general.surgerycenter.surgery.entity.SurgeryPhase;
import com.general.surgerycenter.surgery.entity.SurgeryStatus;
import com.general.surgerycenter.surgery.service.SurgeryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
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
import java.util.Map;

@Tag(name = "Surgeries", description = "إدارة العمليات الجراحية")
@RestController
@RequestMapping("/api/reception/surgeries")
@PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
public class SurgeryController {

    private final SurgeryService surgeryService;

    @Autowired
    public SurgeryController(SurgeryService surgeryService) {
        this.surgeryService = surgeryService;
    }

    @PostMapping
    @Auditable(action = AuditAction.CREATE, entityType = "Surgery",
            description = "إنشاء عملية جراحية جديدة")
    public ResponseEntity<SurgeryResponseDTO> createSurgery(
            @Valid @RequestBody SurgeryRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(surgeryService.createSurgery(dto));
    }

    @PostMapping("/{surgeryId}/start")
    @Auditable(action = AuditAction.UPDATE, entityType = "Surgery",
            description = "بدء العملية الجراحية", idParam = "surgeryId")
    public ResponseEntity<SurgeryResponseDTO> startSurgery(@PathVariable Integer surgeryId) {
        return ResponseEntity.ok(surgeryService.startSurgery(surgeryId));
    }

    /**
     * ✨ جديد: بدء إفاقة مباشرة (بدون إجراء عملية)
     * POST /api/reception/surgeries/{surgeryId}/start-recovery?recoveryRoomId=X
     */
    @PostMapping("/{surgeryId}/start-recovery")
    @Auditable(action = AuditAction.UPDATE, entityType = "Surgery",
            description = "بدء إفاقة مباشرة (بدون عملية)", idParam = "surgeryId")
    public ResponseEntity<SurgeryResponseDTO> startDirectRecovery(
            @PathVariable Integer surgeryId,
            @RequestParam Integer recoveryRoomId,
            @RequestBody(required = false) SurgeryStaffListRequestDTO request) {
        return ResponseEntity.ok(
                surgeryService.startDirectRecovery(surgeryId, recoveryRoomId, request));
    }

    @PostMapping("/{surgeryId}/finish")
    @Auditable(action = AuditAction.UPDATE, entityType = "Surgery",
            description = "إنهاء العملية ونقل المريض لغرفة الاستشفاء", idParam = "surgeryId")
    public ResponseEntity<SurgeryResponseDTO> finishSurgery(
            @PathVariable Integer surgeryId,
            @RequestParam Integer recoveryRoomId,
            @Valid @RequestBody SurgeryStaffListRequestDTO request) {
        return ResponseEntity.ok(
                surgeryService.finishSurgery(surgeryId, recoveryRoomId, request));
    }

    @PostMapping("/{surgeryId}/complete")
    @Auditable(action = AuditAction.UPDATE, entityType = "Surgery",
            description = "إكمال المرحلة الثالثة للعملية", idParam = "surgeryId")
    public ResponseEntity<SurgeryResponseDTO> completePhaseThree(
            @PathVariable Integer surgeryId,
            @Valid @RequestBody SurgeryStaffListRequestDTO request) {
        return ResponseEntity.ok(
                surgeryService.completePhaseThree(surgeryId, request.getStaffList()));
    }

    @PostMapping("/{surgeryId}/cancel")
    @Auditable(action = AuditAction.CANCEL, entityType = "Surgery",
            description = "إلغاء عملية جراحية", idParam = "surgeryId")
    public ResponseEntity<Void> cancelSurgery(
            @PathVariable Integer surgeryId,
            @RequestParam String reason) {
        surgeryService.cancelSurgery(surgeryId, reason);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{surgeryId}")
    public ResponseEntity<SurgeryResponseDTO> getSurgeryById(@PathVariable Integer surgeryId) {
        return ResponseEntity.ok(surgeryService.getSurgeryById(surgeryId));
    }

    @Operation(summary = "جلب طاقم العملية")
    @GetMapping("/{surgeryId}/staff")
    public ResponseEntity<List<SurgeryStaffResponseDTO>> getSurgeryStaff(@PathVariable Integer surgeryId) {
        return ResponseEntity.ok(surgeryService.getSurgeryStaff(surgeryId));
    }

    @Operation(summary = "مسح كل العمليات الملغاة")
    @DeleteMapping("/cleanup-cancelled")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "Surgery",
            description = "مسح كل العمليات الملغاة")
    public ResponseEntity<Map<String, Object>> cleanupCancelled() {
        int deleted = surgeryService.deleteAllCancelledSurgeries();
        return ResponseEntity.ok(Map.of(
                "message", "تم مسح العمليات الملغاة",
                "deletedCount", deleted
        ));
    }

    @Operation(summary = "إعادة عملية ملغاة")
    @PostMapping("/{surgeryId}/restore-cancelled")
    @Auditable(action = AuditAction.RESTORE, entityType = "Surgery",
            description = "استعادة عملية ملغاة", idParam = "surgeryId")
    public ResponseEntity<SurgeryResponseDTO> restoreCancelled(@PathVariable Integer surgeryId) {
        return ResponseEntity.ok(surgeryService.restoreCancelledSurgery(surgeryId));
    }

    @Operation(summary = "حذف عملية ملغاة")
    @DeleteMapping("/{surgeryId}/delete-cancelled")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "Surgery",
            description = "حذف عملية ملغاة نهائياً", idParam = "surgeryId")
    public ResponseEntity<Void> deleteCancelled(@PathVariable Integer surgeryId) {
        surgeryService.deleteCancelledSurgery(surgeryId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/active")
    public ResponseEntity<Page<SurgeryResponseDTO>> getActiveSurgeries(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "surgeryDate") String sortBy,
            @RequestParam(defaultValue = "DESC") String sortDir) {
        Pageable pageable = buildPageable(page, size, sortBy, sortDir);
        return ResponseEntity.ok(surgeryService.getActiveSurgeries(pageable));
    }

    @GetMapping("/search")
    public ResponseEntity<Page<SurgeryResponseDTO>> searchSurgeries(
            @RequestParam(required = false) Integer surgeryId,
            @RequestParam(required = false) String patientName,
            @RequestParam(required = false) String doctorName,
            @RequestParam(required = false) Integer surgeryTypeId,
            @RequestParam(required = false) Integer operationRoomId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate surgeryDateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate surgeryDateTo,
            @RequestParam(required = false) SurgeryStatus status,
            @RequestParam(required = false) SurgeryPhase phase,
            @RequestParam(required = false, defaultValue = "false") Boolean showDeleted,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "surgeryDate") String sortBy,
            @RequestParam(defaultValue = "DESC") String sortDir) {
        Pageable pageable = buildPageable(page, size, sortBy, sortDir);
        return ResponseEntity.ok(surgeryService.searchSurgeries(
                surgeryId, patientName, doctorName, surgeryTypeId, operationRoomId,
                surgeryDateFrom, surgeryDateTo, status, phase, showDeleted, pageable));
    }

    @Operation(summary = "بحث سريع للـ list view (Summary)")
    @GetMapping("/search/summary")
    public ResponseEntity<Page<SurgerySummaryDTO>> searchSummaries(
            @RequestParam(required = false) List<SurgeryPhase> phases,
            @RequestParam(defaultValue = "false") Boolean showDeleted,
            @RequestParam(required = false) Integer surgeryId,
            @RequestParam(required = false) String patientName,
            @RequestParam(required = false) String doctorName,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "surgeryDate") String sortBy,
            @RequestParam(defaultValue = "DESC") String sortDir) {

        List<SurgeryPhase> safePhases = (phases == null || phases.isEmpty())
                ? List.of(SurgeryPhase.PHASE_ONE)
                : phases;

        Pageable pageable = buildPageable(page, size, sortBy, sortDir);
        return ResponseEntity.ok(surgeryService.searchSummariesByPhases(
                safePhases, showDeleted, surgeryId, patientName, doctorName, pageable));
    }

    @PostMapping("/{surgeryId}/soft-delete")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "Surgery",
            description = "أرشفة عملية مكتملة", idParam = "surgeryId")
    public ResponseEntity<SurgeryResponseDTO> softDeleteCompleted(@PathVariable Integer surgeryId) {
        return ResponseEntity.ok(surgeryService.softDeleteCompletedSurgery(surgeryId));
    }

    @PostMapping("/{surgeryId}/restore-deleted")
    @Auditable(action = AuditAction.RESTORE, entityType = "Surgery",
            description = "استعادة عملية مؤرشفة", idParam = "surgeryId")
    public ResponseEntity<SurgeryResponseDTO> restoreDeleted(@PathVariable Integer surgeryId) {
        return ResponseEntity.ok(surgeryService.restoreDeletedSurgery(surgeryId));
    }

    @DeleteMapping("/{surgeryId}/permanent-delete")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "Surgery",
            description = "حذف نهائي لعملية", idParam = "surgeryId")
    public ResponseEntity<Void> permanentDelete(@PathVariable Integer surgeryId) {
        surgeryService.permanentDeleteSurgery(surgeryId);
        return ResponseEntity.noContent().build();
    }

    private Pageable buildPageable(int page, int size, String sortBy, String sortDir) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        int safePage = Math.max(page, 0);
        Sort sort = sortDir.equalsIgnoreCase("ASC")
                ? Sort.by(sortBy).ascending()
                : Sort.by(sortBy).descending();
        return PageRequest.of(safePage, safeSize, sort);
    }
}