package com.general.surgerycenter.doctor.service;

import com.general.surgerycenter.doctor.entity.Doctor;
import com.general.surgerycenter.doctor.entity.DoctorWorkStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface DoctorService {

    Doctor saveDoctor(Doctor doctor);

    // ✅ paginated
    Page<Doctor> getAllDoctors(Pageable pageable);

    Doctor getDoctorById(Integer id);

    // ✅ paginated
    Page<Doctor> searchDoctors(Integer id, String name, String phone, String nationalId,
                               LocalDate dateOfBirth, String specialization,
                               DoctorWorkStatus workStatus, Pageable pageable);

    // List — للاستخدام في dropdowns (مش عايزين pagination هنا)
    List<Doctor> getAllActiveDoctors();

    Doctor updateDoctor(Integer id, Doctor doctor);

    void deleteDoctor(Integer id);

    void restoreDoctor(Integer id);

    Doctor toggleDoctorStatus(Integer id);

    void hardDeleteDoctor(Integer id);

    void updateWorkStatus(Integer doctorId, DoctorWorkStatus status);

    List<Doctor> getAvailableDoctorsBySpecialization(Integer specializationId);

    List<Doctor> getAvailableAnesthesiologists();
}