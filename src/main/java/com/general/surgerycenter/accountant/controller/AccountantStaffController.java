package com.general.surgerycenter.accountant.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.config.SecurityUtils;
import com.general.surgerycenter.staff.dto.*;
import com.general.surgerycenter.staff.entity.StaffType;
import com.general.surgerycenter.staff.exception.StaffSalaryNotFoundException;
import com.general.surgerycenter.staff.service.StaffAttendanceService;
import com.general.surgerycenter.staff.service.StaffSalaryService;
import com.general.surgerycenter.staff.service.StaffService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Tag(name = "Accountant - Staff", description = "بيانات الموظفين للمحاسب")
@RestController
@RequestMapping("/api/accountant/staff")
@PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT')")
@RequiredArgsConstructor
public class AccountantStaffController {

    private final StaffService staffService;
    private final StaffSalaryService staffSalaryService;
    private final StaffAttendanceService attendanceService;
    private final SecurityUtils securityUtils;

    // ═══════════════════════════════════════════════════════════
    //  1. قائمة الموظفين — Paginated
    //  ⚠️ الـ StaffService.searchStaff توقيعه 20 parameter
    //  الإندبوينت بيقبل 5 بس، والباقي null (للتوافق مع الـ service)
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "قائمة الموظفين مع فلترة (Paginated)")
    @GetMapping("/all")
    public ResponseEntity<Page<StaffResponseDTO>> searchStaff(
            @RequestParam(required = false) Integer id,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) StaffType staffType,
            @RequestParam(required = false) Boolean isActive,
            @PageableDefault(size = 50, sort = "staffFullName") Pageable pageable) {

        return ResponseEntity.ok(staffService.searchStaff(
                id,                     // 1.  id
                name,                   // 2.  name
                phone,                  // 3.  phone
                null,                   // 4.  nationalId
                null,                   // 5.  dateOfBirth
                staffType,              // 6.  staffType
                null,                   // 7.  minMorningSalary
                null,                   // 8.  minMidSalary
                null,                   // 9.  minNightSalary
                isActive,               // 10. isActive
                null,                   // 11. qualification
                null,                   // 12. syndicateNumber
                null,                   // 13. hireDateFrom
                null,                   // 14. hireDateTo
                null,                   // 15. emergencyContactName
                null,                   // 16. emergencyContactPhone
                null,                   // 17. licenseExpiryFrom
                null,                   // 18. licenseExpiryTo
                null,                   // 19. fromAge
                null,                   // 20. toAge
                pageable
        ));
    }

    // ═══════════════════════════════════════════════════════════
    //  2. بيانات موظف واحد
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "بيانات موظف واحد")
    @GetMapping("/{staffId}")
    public ResponseEntity<StaffResponseDTO> getStaff(@PathVariable Integer staffId) {
        return ResponseEntity.ok(staffService.getStaffById(staffId));
    }

    // ═══════════════════════════════════════════════════════════
    //  3. الراتب الحالي
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "الراتب الحالي للموظف")
    @GetMapping("/{staffId}/salary/current")
    public ResponseEntity<StaffSalaryResponseDTO> getCurrentSalary(
            @PathVariable Integer staffId) {
        try {
            return ResponseEntity.ok(staffSalaryService.getCurrentSalaryByStaffId(staffId));
        } catch (StaffSalaryNotFoundException e) {
            return ResponseEntity.noContent().build();
        }
    }

    // ═══════════════════════════════════════════════════════════
    //  4. الراتب الساري في تاريخ معين
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "الراتب الساري في تاريخ معين")
    @GetMapping("/{staffId}/salary/at")
    public ResponseEntity<StaffSalaryResponseDTO> getSalaryAtDate(
            @PathVariable Integer staffId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        try {
            return ResponseEntity.ok(staffSalaryService.getSalaryAtDate(staffId, date));
        } catch (StaffSalaryNotFoundException e) {
            return ResponseEntity.noContent().build();
        }
    }

    // ═══════════════════════════════════════════════════════════
    //  5. السجل التاريخي للرواتب
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "السجل التاريخي لرواتب الموظف")
    @GetMapping("/{staffId}/salary/history")
    public ResponseEntity<List<StaffSalaryResponseDTO>> getSalaryHistory(
            @PathVariable Integer staffId) {
        return ResponseEntity.ok(
                staffSalaryService.getSalaryHistoryByStaffId(staffId));
    }

    // ═══════════════════════════════════════════════════════════
    //  6. سجل الحضور
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "سجل حضور وانصراف موظف")
    @GetMapping("/{staffId}/attendance")
    public ResponseEntity<Page<StaffAttendanceResponseDTO>> getAttendance(
            @PathVariable Integer staffId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100));

        return ResponseEntity.ok(
                attendanceService.getAttendanceForStaff(staffId, from, to, pageable));
    }

    // ═══════════════════════════════════════════════════════════
    //  7. ملخص الحضور
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "ملخص حضور الموظف")
    @GetMapping("/{staffId}/attendance/summary")
    public ResponseEntity<StaffAttendanceSummaryDTO> getAttendanceSummary(
            @PathVariable Integer staffId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {

        return ResponseEntity.ok(
                attendanceService.getSummary(staffId, from, to));
    }

    // ═══════════════════════════════════════════════════════════
    //  8. إضافة حضور جديد
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "تسجيل حضور جديد لموظف")
    @PostMapping("/{staffId}/attendance")
    @Auditable(action = AuditAction.CREATE, entityType = "StaffAttendance",
            description = "تسجيل حضور جديد لموظف", idParam = "staffId")
    public ResponseEntity<StaffAttendanceResponseDTO> addAttendance(
            @PathVariable Integer staffId,
            @Valid @RequestBody AddAttendanceRequestDTO dto) {

        Integer currentUserId = securityUtils.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(attendanceService.addAttendance(staffId, dto, currentUserId));
    }

    // ═══════════════════════════════════════════════════════════
    //  9. حذف حضور
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "حذف سجل حضور")
    @DeleteMapping("/attendance/{attendanceId}")
    @Auditable(action = AuditAction.DELETE, entityType = "StaffAttendance",
            description = "حذف سجل حضور", idParam = "attendanceId")
    public ResponseEntity<Map<String, Object>> deleteAttendance(
            @PathVariable Integer attendanceId) {
        attendanceService.deleteAttendance(attendanceId);
        return ResponseEntity.ok(Map.of(
                "status", 200,
                "message", "تم حذف سجل الحضور بنجاح",
                "attendanceId", attendanceId
        ));
    }
}