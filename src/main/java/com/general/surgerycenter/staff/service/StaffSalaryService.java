package com.general.surgerycenter.staff.service;

import com.general.surgerycenter.staff.dto.StaffSalaryRequestDTO;
import com.general.surgerycenter.staff.dto.StaffSalaryResponseDTO;

import java.time.LocalDate;
import java.util.List;

public interface StaffSalaryService {

    /**
     * إضافة راتب جديد بغض النظر عن التاريخ.
     * - لو effectiveDate في المستقبل → مجدول (isCurrent=false)
     * - لو effectiveDate <= today → يُعتبر الساري حاليًا (isCurrent=true)
     * - ممنوع تكرار نفس التاريخ لنفس الموظف
     */
    StaffSalaryResponseDTO addSalary(StaffSalaryRequestDTO dto);

    /**
     * تعديل راتب موجود.
     */
    StaffSalaryResponseDTO updateSalary(Integer salaryId, StaffSalaryRequestDTO dto);

    /**
     * الراتب الساري حاليًا (بتاريخ النهاردة).
     * لو مفيش راتب ساري → يرمي StaffSalaryNotFoundException.
     */
    StaffSalaryResponseDTO getCurrentSalaryByStaffId(Integer staffId);

    /**
     * الراتب الساري في تاريخ معين.
     * مفيد للتقارير التاريخية ("الراتب في يوم 2026-01-15").
     */
    StaffSalaryResponseDTO getSalaryAtDate(Integer staffId, LocalDate date);

    /**
     * كل رواتب الموظف (السجل التاريخي).
     */
    List<StaffSalaryResponseDTO> getSalaryHistoryByStaffId(Integer staffId);

    /**
     * الرواتب المجدولة (اللي effectiveDate في المستقبل).
     */
    List<StaffSalaryResponseDTO> getFutureSalaries(Integer staffId);

    /**
     * جلب راتب بواسطة الـ ID.
     */
    StaffSalaryResponseDTO getSalaryById(Integer salaryId);

    /**
     * حذف راتب.
     */
    void deleteSalary(Integer salaryId);

    /**
     * جلب كل الرواتب (للمشرفين).
     */
    List<StaffSalaryResponseDTO> getAllSalaries();
}