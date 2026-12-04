package com.general.surgerycenter.patients.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.patients.dto.PatientPickerDTO;
import com.general.surgerycenter.patients.dto.PatientRequestDTO;
import com.general.surgerycenter.patients.dto.PatientResponseDTO;
import com.general.surgerycenter.patients.dto.PatientSummaryDTO;
import com.general.surgerycenter.patients.entity.BloodType;
import com.general.surgerycenter.patients.entity.Gender;
import com.general.surgerycenter.patients.entity.MaritalStatus;
import com.general.surgerycenter.patients.service.PatientService;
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
import java.util.Set;

@RestController
@RequestMapping("/api/admin/patients")
@PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
public class PatientController {

    private final PatientService patientService;

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "patientID", "patientFullName", "patientPhone",
            "patientDateOfBirth", "registrationDate", "patientNationalID"
    );

    @Autowired
    public PatientController(PatientService patientService) {
        this.patientService = patientService;
    }

    // ═══════════════════════════════════════════════════════
    //  ✍️ عمليات الكتابة — مع @Auditable
    // ═══════════════════════════════════════════════════════

    @PostMapping("/save")
    @Auditable(action = AuditAction.CREATE, entityType = "Patient",
            description = "إضافة مريض جديد")
    public ResponseEntity<PatientResponseDTO> createPatient(
            @Valid @RequestBody PatientRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(patientService.createPatient(dto));
    }

    @PutMapping("/update/{id}")
    @Auditable(action = AuditAction.UPDATE, entityType = "Patient",
            description = "تعديل بيانات مريض", idParam = "id")
    public ResponseEntity<PatientResponseDTO> updatePatient(
            @PathVariable Integer id,
            @Valid @RequestBody PatientRequestDTO dto) {
        return ResponseEntity.ok(patientService.updatePatient(id, dto));
    }

    @PatchMapping("/toggle-status/{id}")
    @Auditable(action = AuditAction.UPDATE, entityType = "Patient",
            description = "تفعيل/تعطيل مريض", idParam = "id")
    public ResponseEntity<PatientResponseDTO> toggleStatus(@PathVariable Integer id) {
        return ResponseEntity.ok(patientService.togglePatientStatus(id));
    }

    @DeleteMapping("/delete/{id}")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "Patient",
            description = "تعطيل مريض", idParam = "id")
    public ResponseEntity<Void> softDeletePatient(@PathVariable Integer id) {
        patientService.softDeletePatient(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/hard-delete/{id}")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "Patient",
            description = "حذف نهائي لمريض", idParam = "id")
    public ResponseEntity<Void> hardDeletePatient(@PathVariable Integer id) {
        patientService.hardDeletePatient(id);
        return ResponseEntity.noContent().build();
    }

    // ═══════════════════════════════════════════════════════
    //  📖 قراءة — بدون @Auditable
    // ═══════════════════════════════════════════════════════

    @GetMapping("/{id}")
    public ResponseEntity<PatientResponseDTO> getPatientById(@PathVariable Integer id) {
        return ResponseEntity.ok(patientService.getPatientById(id));
    }

    @GetMapping("/national-id/{nationalId}")
    public ResponseEntity<PatientResponseDTO> getPatientByNationalId(@PathVariable String nationalId) {
        return ResponseEntity.ok(patientService.getPatientByNationalId(nationalId));
    }

    @GetMapping("/phone/{phone}")
    public ResponseEntity<PatientResponseDTO> getPatientByPhone(@PathVariable String phone) {
        return ResponseEntity.ok(patientService.getPatientByPhone(phone));
    }

    @GetMapping("/all")
    public ResponseEntity<List<PatientResponseDTO>> getAllPatients() {
        return ResponseEntity.ok(patientService.getAllPatients());
    }

    @GetMapping("/all/paged")
    public ResponseEntity<Page<PatientSummaryDTO>> getAllPatientsPaged(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(defaultValue = "patientID") String sortBy,
            @RequestParam(defaultValue = "DESC") String sortDir) {
        Pageable pageable = buildPageable(page, size, sortBy, sortDir);
        return ResponseEntity.ok(patientService.getAllPatientsPaged(pageable));
    }

    @GetMapping("/search")
    public ResponseEntity<List<PatientResponseDTO>> searchPatients(
            @RequestParam(required = false) Integer id,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) String nationalId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateOfBirth,
            @RequestParam(required = false) Gender gender,
            @RequestParam(required = false) Boolean isActive,
            @RequestParam(required = false) BloodType bloodType,
            @RequestParam(required = false) MaritalStatus maritalStatus,
            @RequestParam(required = false) String occupation,
            @RequestParam(required = false) String guardianName,
            @RequestParam(required = false) String guardianPhone,
            @RequestParam(required = false) String allergy,
            @RequestParam(required = false) String chronicDisease,
            @RequestParam(required = false) Integer fromAge,
            @RequestParam(required = false) Integer toAge,
            @RequestParam(required = false) String query,
            @RequestParam(required = false, defaultValue = "30") Integer limit) {

        return ResponseEntity.ok(patientService.searchPatients(
                id, name, phone, nationalId, dateOfBirth, gender, isActive,
                bloodType, maritalStatus, occupation,
                guardianName, guardianPhone, allergy, chronicDisease,
                fromAge, toAge, query, limit));
    }

    @GetMapping("/search/paged")
    public ResponseEntity<Page<PatientResponseDTO>> searchPatientsPaged(
            @RequestParam(required = false) Integer id,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) String nationalId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateOfBirth,
            @RequestParam(required = false) Gender gender,
            @RequestParam(required = false) Boolean isActive,
            @RequestParam(required = false) BloodType bloodType,
            @RequestParam(required = false) MaritalStatus maritalStatus,
            @RequestParam(required = false) String occupation,
            @RequestParam(required = false) String guardianName,
            @RequestParam(required = false) String guardianPhone,
            @RequestParam(required = false) String allergy,
            @RequestParam(required = false) String chronicDisease,
            @RequestParam(required = false) Integer fromAge,
            @RequestParam(required = false) Integer toAge,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(defaultValue = "patientID") String sortBy,
            @RequestParam(defaultValue = "DESC") String sortDir) {

        Pageable pageable = buildPageable(page, size, sortBy, sortDir);
        return ResponseEntity.ok(patientService.searchPatientsPaged(
                id, name, phone, nationalId, dateOfBirth, gender, isActive,
                bloodType, maritalStatus, occupation,
                guardianName, guardianPhone, allergy, chronicDisease,
                fromAge, toAge, query, pageable));
    }

    @GetMapping("/search-lite")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST', 'STOREKEEPER')")
    public ResponseEntity<List<PatientPickerDTO>> searchLite(
            @RequestParam String query,
            @RequestParam(required = false, defaultValue = "30") Integer limit) {
        return ResponseEntity.ok(patientService.searchPatientsLite(query, limit));
    }

    private Pageable buildPageable(int page, int size, String sortBy, String sortDir) {
        int safeSize = Math.min(Math.max(size, 1), 200);
        int safePage = Math.max(page, 0);

        String safeSortBy = ALLOWED_SORT_FIELDS.contains(sortBy)
                ? sortBy
                : "patientID";

        Sort sort = sortDir.equalsIgnoreCase("ASC")
                ? Sort.by(safeSortBy).ascending()
                : Sort.by(safeSortBy).descending();
        return PageRequest.of(safePage, safeSize, sort);
    }
}