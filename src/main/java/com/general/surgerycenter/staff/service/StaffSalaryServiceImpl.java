package com.general.surgerycenter.staff.service;

import com.general.surgerycenter.staff.dto.StaffSalaryMapper;
import com.general.surgerycenter.staff.dto.StaffSalaryRequestDTO;
import com.general.surgerycenter.staff.dto.StaffSalaryResponseDTO;
import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.entity.StaffSalary;
import com.general.surgerycenter.staff.exception.StaffNotFoundException;
import com.general.surgerycenter.staff.exception.StaffSalaryNotFoundException;
import com.general.surgerycenter.staff.repository.StaffRepository;
import com.general.surgerycenter.staff.repository.StaffSalaryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class StaffSalaryServiceImpl implements StaffSalaryService {

    private final StaffSalaryRepository staffSalaryRepository;
    private final StaffRepository staffRepository;
    private final StaffSalaryMapper staffSalaryMapper;

    // ═══════════════════════════════════════════════════════════
    //  1. إضافة / تحديث راتب (Upsert)
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional
    public StaffSalaryResponseDTO addSalary(StaffSalaryRequestDTO dto) {

        Staff staff = staffRepository.findById(dto.getStaffId())
                .orElseThrow(() -> new StaffNotFoundException("الموظف غير موجود"));

        LocalDate effectiveDate = dto.getEffectiveDate() != null
                ? dto.getEffectiveDate()
                : LocalDate.now();

        LocalDate today = LocalDate.now();
        boolean shouldBeCurrent = !effectiveDate.isAfter(today); // effectiveDate <= today

        // 🔄 لو الراتب موجود بنفس التاريخ → عدّله بدل ما ترفضه
        Optional<StaffSalary> existing = staffSalaryRepository
                .findByStaff_StaffIdAndEffectiveDate(dto.getStaffId(), effectiveDate);

        if (existing.isPresent()) {
            StaffSalary salary = existing.get();

            if (shouldBeCurrent) {
                staffSalaryRepository.setAllSalariesToNotCurrent(dto.getStaffId());
            }

            staffSalaryMapper.updateEntityFromDTO(dto, salary);
            salary.setEffectiveDate(effectiveDate);
            salary.setIsCurrent(shouldBeCurrent);

            StaffSalary saved = staffSalaryRepository.save(salary);

            log.info("تم تحديث راتب موجود للموظف [{}] — تاريخ [{}] — isCurrent=[{}]",
                    dto.getStaffId(), effectiveDate, shouldBeCurrent);

            return staffSalaryMapper.toResponseDTO(saved);
        }

        // ➕ إضافة راتب جديد
        if (shouldBeCurrent) {
            staffSalaryRepository.setAllSalariesToNotCurrent(dto.getStaffId());
        }

        StaffSalary salary = staffSalaryMapper.toEntity(dto, staff);
        salary.setEffectiveDate(effectiveDate);
        salary.setIsCurrent(shouldBeCurrent);

        StaffSalary saved = staffSalaryRepository.save(salary);

        log.info("تم إضافة راتب جديد للموظف [{}] — ساري من [{}] — isCurrent=[{}]",
                dto.getStaffId(), effectiveDate, shouldBeCurrent);

        return staffSalaryMapper.toResponseDTO(saved);
    }

    // ═══════════════════════════════════════════════════════════
    //  2. تعديل راتب موجود
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional
    public StaffSalaryResponseDTO updateSalary(Integer salaryId, StaffSalaryRequestDTO dto) {

        StaffSalary existing = staffSalaryRepository.findById(salaryId)
                .orElseThrow(() -> new StaffSalaryNotFoundException("الراتب غير موجود"));

        // لو غيّر التاريخ، نتأكد إنه مش مكرر
        if (dto.getEffectiveDate() != null
                && !dto.getEffectiveDate().equals(existing.getEffectiveDate())) {

            if (staffSalaryRepository.existsByStaff_StaffIdAndEffectiveDate(
                    existing.getStaff().getStaffId(), dto.getEffectiveDate())) {
                throw new IllegalStateException(
                        "يوجد راتب آخر بنفس تاريخ السريان: " + dto.getEffectiveDate());
            }
            existing.setEffectiveDate(dto.getEffectiveDate());

            // إعادة حساب isCurrent
            boolean shouldBeCurrent = !dto.getEffectiveDate().isAfter(LocalDate.now());
            if (shouldBeCurrent) {
                staffSalaryRepository.setAllSalariesToNotCurrent(
                        existing.getStaff().getStaffId());
            }
            existing.setIsCurrent(shouldBeCurrent);
        }

        // تحديث بقية الحقول (المبالغ)
        staffSalaryMapper.updateEntityFromDTO(dto, existing);

        StaffSalary updated = staffSalaryRepository.save(existing);
        return staffSalaryMapper.toResponseDTO(updated);
    }

    // ═══════════════════════════════════════════════════════════
    //  3. الراتب الساري حاليًا
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public StaffSalaryResponseDTO getCurrentSalaryByStaffId(Integer staffId) {

        if (!staffRepository.existsById(staffId)) {
            throw new StaffNotFoundException("الموظف غير موجود");
        }

        LocalDate today = LocalDate.now();

        StaffSalary salary = staffSalaryRepository
                .findCurrentEffectiveSalary(staffId, today)
                .orElseThrow(() -> new StaffSalaryNotFoundException(
                        "لا يوجد راتب ساري لهذا الموظف حتى تاريخ: " + today));

        return staffSalaryMapper.toResponseDTO(salary);
    }

    // ═══════════════════════════════════════════════════════════
    //  4. الراتب الساري في تاريخ معين
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public StaffSalaryResponseDTO getSalaryAtDate(Integer staffId, LocalDate date) {

        if (!staffRepository.existsById(staffId)) {
            throw new StaffNotFoundException("الموظف غير موجود");
        }

        LocalDate targetDate = (date != null) ? date : LocalDate.now();

        StaffSalary salary = staffSalaryRepository
                .findCurrentEffectiveSalary(staffId, targetDate)
                .orElseThrow(() -> new StaffSalaryNotFoundException(
                        "لا يوجد راتب ساري حتى تاريخ: " + targetDate));

        return staffSalaryMapper.toResponseDTO(salary);
    }

    // ═══════════════════════════════════════════════════════════
    //  5. السجل التاريخي
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public List<StaffSalaryResponseDTO> getSalaryHistoryByStaffId(Integer staffId) {

        if (!staffRepository.existsById(staffId)) {
            throw new StaffNotFoundException("الموظف غير موجود");
        }

        return staffSalaryRepository.findByStaff_StaffIdOrderByEffectiveDateDesc(staffId)
                .stream()
                .map(staffSalaryMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    // ═══════════════════════════════════════════════════════════
    //  6. الرواتب المجدولة
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public List<StaffSalaryResponseDTO> getFutureSalaries(Integer staffId) {

        if (!staffRepository.existsById(staffId)) {
            throw new StaffNotFoundException("الموظف غير موجود");
        }

        return staffSalaryRepository.findFutureSalaries(staffId, LocalDate.now())
                .stream()
                .map(staffSalaryMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    // ═══════════════════════════════════════════════════════════
    //  7. راتب بالـ ID
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public StaffSalaryResponseDTO getSalaryById(Integer salaryId) {
        StaffSalary salary = staffSalaryRepository.findById(salaryId)
                .orElseThrow(() -> new StaffSalaryNotFoundException("الراتب غير موجود"));
        return staffSalaryMapper.toResponseDTO(salary);
    }

    // ═══════════════════════════════════════════════════════════
    //  8. حذف راتب
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional
    public void deleteSalary(Integer salaryId) {
        StaffSalary salary = staffSalaryRepository.findById(salaryId)
                .orElseThrow(() -> new StaffSalaryNotFoundException("الراتب غير موجود"));

        Integer staffId = salary.getStaff().getStaffId();
        boolean wasCurrent = Boolean.TRUE.equals(salary.getIsCurrent());

        staffSalaryRepository.deleteById(salaryId);

        // لو كان هو الراتب الساري → نبحث عن الراتب اللي قبله ونخليه current
        if (wasCurrent) {
            LocalDate today = LocalDate.now();
            Optional<StaffSalary> newCurrent = staffSalaryRepository
                    .findCurrentEffectiveSalary(staffId, today);
            newCurrent.ifPresent(s -> {
                s.setIsCurrent(true);
                staffSalaryRepository.save(s);
            });
        }
    }

    // ═══════════════════════════════════════════════════════════
    //  9. كل الرواتب
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public List<StaffSalaryResponseDTO> getAllSalaries() {
        return staffSalaryRepository.findAll()
                .stream()
                .map(staffSalaryMapper::toResponseDTO)
                .collect(Collectors.toList());
    }
}