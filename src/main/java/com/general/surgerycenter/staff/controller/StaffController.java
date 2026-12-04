package com.general.surgerycenter.staff.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.staff.dto.StaffRequestDTO;
import com.general.surgerycenter.staff.dto.StaffResponseDTO;
import com.general.surgerycenter.staff.dto.StaffSalaryRequestDTO;
import com.general.surgerycenter.staff.dto.StaffSalaryResponseDTO;
import com.general.surgerycenter.staff.entity.Qualification;
import com.general.surgerycenter.staff.entity.StaffType;
import com.general.surgerycenter.staff.exception.StaffSalaryNotFoundException;
import com.general.surgerycenter.staff.service.StaffSalaryService;
import com.general.surgerycenter.staff.service.StaffService;
import io.swagger.v3.oas.annotations.Operation;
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
import java.util.List;

@RestController
@RequestMapping("/api/admin/staff")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class StaffController {

    private final StaffService staffService;
    private final StaffSalaryService staffSalaryService;

    // ═══════════════════════════════════════════════════════════
    //  الموظفون
    // ═══════════════════════════════════════════════════════════

    @PostMapping("/save")
    @Auditable(action = AuditAction.CREATE, entityType = "Staff",
            description = "إضافة موظف جديد")
    public ResponseEntity<StaffResponseDTO> createStaff(
            @Valid @RequestBody StaffRequestDTO dto) {
        StaffResponseDTO saved = staffService.saveStaff(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @GetMapping("/search")
    public ResponseEntity<Page<StaffResponseDTO>> searchStaff(
            @RequestParam(required = false) Integer id,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) String nationalId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateOfBirth,
            @RequestParam(required = false) StaffType staffType,
            @RequestParam(required = false) BigDecimal minMorningSalary,
            @RequestParam(required = false) BigDecimal minMidSalary,
            @RequestParam(required = false) BigDecimal minNightSalary,
            @RequestParam(required = false) Boolean isActive,
            @RequestParam(required = false) Qualification qualification,
            @RequestParam(required = false) String syndicateNumber,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hireDateFrom,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hireDateTo,
            @RequestParam(required = false) String emergencyContactName,
            @RequestParam(required = false) String emergencyContactPhone,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate licenseExpiryFrom,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate licenseExpiryTo,
            @RequestParam(required = false) Integer fromAge,
            @RequestParam(required = false) Integer toAge,
            @PageableDefault(size = 20, sort = "staffId") Pageable pageable
    ) {
        return ResponseEntity.ok(staffService.searchStaff(
                id, name, phone, nationalId, dateOfBirth,
                staffType, minMorningSalary, minMidSalary, minNightSalary, isActive,
                qualification, syndicateNumber,
                hireDateFrom, hireDateTo,
                emergencyContactName, emergencyContactPhone,
                licenseExpiryFrom, licenseExpiryTo,
                fromAge, toAge,
                pageable
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<StaffResponseDTO> getStaffById(@PathVariable Integer id) {
        return ResponseEntity.ok(staffService.getStaffById(id));
    }

    @GetMapping("/all")
    public ResponseEntity<Page<StaffResponseDTO>> getAllStaff(
            @PageableDefault(size = 20, sort = "staffId") Pageable pageable) {
        return ResponseEntity.ok(staffService.getAllStaff(pageable));
    }

    @PutMapping("/update/{id}")
    @Auditable(action = AuditAction.UPDATE, entityType = "Staff",
            description = "تعديل بيانات موظف", idParam = "id")
    public ResponseEntity<StaffResponseDTO> updateStaff(
            @PathVariable Integer id,
            @Valid @RequestBody StaffRequestDTO dto) {
        return ResponseEntity.ok(staffService.updateStaff(id, dto));
    }

    @DeleteMapping("/delete/{id}")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "Staff",
            description = "تعطيل موظف", idParam = "id")
    public ResponseEntity<Void> deleteStaff(@PathVariable Integer id) {
        staffService.deleteStaff(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/hard-delete/{id}")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "Staff",
            description = "حذف نهائي لموظف", idParam = "id")
    public ResponseEntity<Void> hardDeleteStaff(@PathVariable Integer id) {
        staffService.hardDeleteStaff(id);
        return ResponseEntity.noContent().build();
    }

    // ═══════════════════════════════════════════════════════════
    //  رواتب الموظفين
    // ═══════════════════════════════════════════════════════════

    @Operation(summary = "إضافة أو تحديث راتب لموظف")
    @PostMapping("/salary")
    @Auditable(action = AuditAction.CREATE, entityType = "StaffSalary",
            description = "إضافة راتب لموظف")
    public ResponseEntity<StaffSalaryResponseDTO> addSalary(
            @Valid @RequestBody StaffSalaryRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(staffSalaryService.addSalary(dto));
    }

    @Operation(summary = "تعديل راتب موجود")
    @PutMapping("/salary/{salaryId}")
    @Auditable(action = AuditAction.UPDATE, entityType = "StaffSalary",
            description = "تعديل راتب موظف", idParam = "salaryId")
    public ResponseEntity<StaffSalaryResponseDTO> updateSalary(
            @PathVariable Integer salaryId,
            @Valid @RequestBody StaffSalaryRequestDTO dto) {
        return ResponseEntity.ok(staffSalaryService.updateSalary(salaryId, dto));
    }

    @Operation(summary = "الراتب الحالي للموظف")
    @GetMapping("/salary/current/{staffId}")
    public ResponseEntity<StaffSalaryResponseDTO> getCurrentSalary(
            @PathVariable Integer staffId) {
        try {
            return ResponseEntity.ok(staffSalaryService.getCurrentSalaryByStaffId(staffId));
        } catch (StaffSalaryNotFoundException e) {
            return ResponseEntity.noContent().build();
        }
    }

    @Operation(summary = "الراتب الساري في تاريخ معين")
    @GetMapping("/salary/at/{staffId}")
    public ResponseEntity<StaffSalaryResponseDTO> getSalaryAtDate(
            @PathVariable Integer staffId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(staffSalaryService.getSalaryAtDate(staffId, date));
    }

    @Operation(summary = "السجل التاريخي لرواتب الموظف")
    @GetMapping("/salary/history/{staffId}")
    public ResponseEntity<List<StaffSalaryResponseDTO>> getSalaryHistory(
            @PathVariable Integer staffId) {
        return ResponseEntity.ok(staffSalaryService.getSalaryHistoryByStaffId(staffId));
    }

    @Operation(summary = "الرواتب المجدولة للموظف")
    @GetMapping("/salary/future/{staffId}")
    public ResponseEntity<List<StaffSalaryResponseDTO>> getFutureSalaries(
            @PathVariable Integer staffId) {
        return ResponseEntity.ok(staffSalaryService.getFutureSalaries(staffId));
    }

    @Operation(summary = "جلب راتب بواسطة الـ ID")
    @GetMapping("/salary/{salaryId}")
    public ResponseEntity<StaffSalaryResponseDTO> getSalaryById(
            @PathVariable Integer salaryId) {
        return ResponseEntity.ok(staffSalaryService.getSalaryById(salaryId));
    }

    @Operation(summary = "حذف راتب")
    @DeleteMapping("/salary/{salaryId}")
    @Auditable(action = AuditAction.DELETE, entityType = "StaffSalary",
            description = "حذف راتب موظف", idParam = "salaryId")
    public ResponseEntity<Void> deleteSalary(@PathVariable Integer salaryId) {
        staffSalaryService.deleteSalary(salaryId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "كل الرواتب")
    @GetMapping("/salary/all")
    public ResponseEntity<List<StaffSalaryResponseDTO>> getAllSalaries() {
        return ResponseEntity.ok(staffSalaryService.getAllSalaries());
    }
}