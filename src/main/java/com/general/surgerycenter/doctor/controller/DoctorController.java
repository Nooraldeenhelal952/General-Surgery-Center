package com.general.surgerycenter.doctor.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.doctor.entity.Doctor;
import com.general.surgerycenter.doctor.entity.DoctorWorkStatus;
import com.general.surgerycenter.doctor.service.DoctorService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/doctors")
public class DoctorController {

    @Autowired
    private DoctorService doctorService;

    @PostMapping("/save")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.CREATE, entityType = "Doctor",
            description = "إضافة طبيب جديد")
    public ResponseEntity<Doctor> createDoctor(@RequestBody Doctor doctor) {
        return ResponseEntity.status(HttpStatus.CREATED).body(doctorService.saveDoctor(doctor));
    }

    // ✅ paginated
    @GetMapping("/get-all")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<Page<Doctor>> getAllDoctors(
            @PageableDefault(size = 20, sort = "doctorId") Pageable pageable) {
        return ResponseEntity.ok(doctorService.getAllDoctors(pageable));
    }

    @GetMapping("/get-by-id")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<Doctor> getDoctorById(@RequestParam Integer id) {
        return ResponseEntity.ok(doctorService.getDoctorById(id));
    }

    // ✅ paginated
    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<Page<Doctor>> searchDoctors(
            @RequestParam(required = false) Integer id,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) String nationalId,
            @RequestParam(required = false) LocalDate dateOfBirth,
            @RequestParam(required = false) String specialization,
            @RequestParam(required = false) DoctorWorkStatus workStatus,
            @PageableDefault(size = 20, sort = "doctorId") Pageable pageable) {
        return ResponseEntity.ok(doctorService.searchDoctors(
                id, name, phone, nationalId, dateOfBirth, specialization, workStatus, pageable));
    }

    // List — للـ dropdowns
    @GetMapping("/active")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<Doctor>> getActiveDoctors() {
        return ResponseEntity.ok(doctorService.getAllActiveDoctors());
    }

    // List — للـ dropdowns
    @GetMapping("/available-anesthesiologists")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<Doctor>> getAvailableAnesthesiologists() {
        return ResponseEntity.ok(doctorService.getAvailableAnesthesiologists());
    }

    @PutMapping("/update/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.UPDATE, entityType = "Doctor",
            description = "تعديل بيانات طبيب", idParam = "id")
    public ResponseEntity<Doctor> updateDoctor(
            @PathVariable Integer id,
            @RequestBody Doctor doctor) {
        return ResponseEntity.ok(doctorService.updateDoctor(id, doctor));
    }

    @PatchMapping("/toggle-status/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.UPDATE, entityType = "Doctor",
            description = "تفعيل/تعطيل طبيب", idParam = "id")
    public ResponseEntity<Doctor> toggleDoctorStatus(@PathVariable Integer id) {
        return ResponseEntity.ok(doctorService.toggleDoctorStatus(id));
    }

    // ✅ رسالة تأكيد
    @DeleteMapping("/delete/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "Doctor",
            description = "تعطيل حساب طبيب", idParam = "id")
    public ResponseEntity<Map<String, Object>> deleteDoctor(@PathVariable Integer id) {
        doctorService.deleteDoctor(id);
        return ResponseEntity.ok(Map.of(
                "status", 200,
                "message", "تم تعطيل حساب الطبيب بنجاح",
                "doctorId", id
        ));
    }

    @PatchMapping("/restore/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.RESTORE, entityType = "Doctor",
            description = "استعادة طبيب معطّل", idParam = "id")
    public ResponseEntity<Doctor> restoreDoctor(@PathVariable Integer id) {
        doctorService.restoreDoctor(id);
        return ResponseEntity.ok(doctorService.getDoctorById(id));
    }

    // ✅ رسالة تأكيد
    @DeleteMapping("/hard-delete/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "Doctor",
            description = "حذف نهائي لطبيب", idParam = "id")
    public ResponseEntity<Map<String, Object>> hardDeleteDoctor(@PathVariable Integer id) {
        doctorService.hardDeleteDoctor(id);
        return ResponseEntity.ok(Map.of(
                "status", 200,
                "message", "تم الحذف النهائي للطبيب بنجاح",
                "doctorId", id
        ));
    }
}