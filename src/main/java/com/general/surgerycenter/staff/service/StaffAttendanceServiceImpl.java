package com.general.surgerycenter.staff.service;

import com.general.surgerycenter.staff.dto.AddAttendanceRequestDTO;
import com.general.surgerycenter.staff.dto.StaffAttendanceResponseDTO;
import com.general.surgerycenter.staff.dto.StaffAttendanceSummaryDTO;
import com.general.surgerycenter.staff.dto.StaffSalaryResponseDTO;
import com.general.surgerycenter.staff.entity.ShiftType;
import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.entity.StaffAttendance;
import com.general.surgerycenter.staff.exception.StaffNotFoundException;
import com.general.surgerycenter.staff.exception.StaffSalaryNotFoundException;
import com.general.surgerycenter.staff.repository.StaffAttendanceRepository;
import com.general.surgerycenter.staff.repository.StaffRepository;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class StaffAttendanceServiceImpl implements StaffAttendanceService {

    private final StaffAttendanceRepository attendanceRepository;
    private final StaffRepository staffRepository;
    private final StaffSalaryService staffSalaryService;
    private final UserAccountRepository userRepository;

    // ═══════════════════════════════════════════════════════════
    //  1. جلب سجل الحضور (Paged)
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public Page<StaffAttendanceResponseDTO> getAttendanceForStaff(
            Integer staffId, LocalDate from, LocalDate to, Pageable pageable) {

        if (!staffRepository.existsById(staffId)) {
            throw new StaffNotFoundException("الموظف غير موجود: " + staffId);
        }

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null) to = LocalDate.now();

        return attendanceRepository
                .findByStaffAndDateRange(staffId, from, to, pageable)
                .map(this::mapToDTO);
    }

    // ═══════════════════════════════════════════════════════════
    //  2. ملخص الحضور
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public StaffAttendanceSummaryDTO getSummary(
            Integer staffId, LocalDate from, LocalDate to) {

        if (!staffRepository.existsById(staffId)) {
            throw new StaffNotFoundException("الموظف غير موجود: " + staffId);
        }

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null) to = LocalDate.now();

        long days = attendanceRepository.countDistinctDays(staffId, from, to);
        long shifts = attendanceRepository.countShifts(staffId, from, to);
        BigDecimal earnings = attendanceRepository.sumEarnings(staffId, from, to);
        long flagged = attendanceRepository.countFlagged(staffId, from, to);

        return StaffAttendanceSummaryDTO.builder()
                .totalDays(days)
                .totalShifts(shifts)
                .totalEarnings(earnings != null ? earnings : BigDecimal.ZERO)
                .flaggedCount(flagged)
                .build();
    }

    // ═══════════════════════════════════════════════════════════
    //  3. إضافة حضور جديد
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional
    public StaffAttendanceResponseDTO addAttendance(
            Integer staffId, AddAttendanceRequestDTO dto, Integer currentUserId) {

        // 1. الموظف موجود؟
        Staff staff = staffRepository.findById(staffId)
                .orElseThrow(() -> new StaffNotFoundException("الموظف غير موجود: " + staffId));

        // 2. الموظف نشط؟
        if (Boolean.FALSE.equals(staff.getIsActive())) {
            throw new IllegalStateException("لا يمكن تسجيل حضور لموظف غير نشط");
        }

        // 3. التاريخ مش في المستقبل
        LocalDate today = LocalDate.now();
        if (dto.getAttendanceDate().isAfter(today)) {
            throw new IllegalArgumentException("لا يمكن تسجيل حضور بتاريخ مستقبلي");
        }

        // 4. مفيش تكرار (نفس اليوم + نفس الشيفت)
        boolean duplicate = attendanceRepository
                .existsByStaff_StaffIdAndAttendanceDateAndShiftType(
                        staffId, dto.getAttendanceDate(), dto.getShiftType());
        if (duplicate) {
            throw new IllegalStateException(
                    String.format("الموظف عنده بالفعل شيفت %s مسجل بتاريخ %s",
                            shiftTypeArabic(dto.getShiftType()), dto.getAttendanceDate()));
        }

        // 5. جلب الراتب الساري في تاريخ الحضور
        StaffSalaryResponseDTO salary;
        try {
            salary = staffSalaryService.getSalaryAtDate(staffId, dto.getAttendanceDate());
        } catch (StaffSalaryNotFoundException e) {
            throw new IllegalStateException(
                    "الموظف ملوش راتب ساري بتاريخ " + dto.getAttendanceDate()
                            + " — أضف راتب أولاً");
        }

        // 6. تحديد السعر حسب نوع الشيفت
        BigDecimal price = switch (dto.getShiftType()) {
            case MORNING -> salary.getShiftMorningSalary();
            case MID     -> salary.getShiftMidSalary();
            case NIGHT   -> salary.getShiftNightSalary();
        };

        if (price == null || price.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException(
                    "سعر الشيفت " + shiftTypeArabic(dto.getShiftType())
                            + " غير محدد في راتب الموظف الساري");
        }

        // 7. مين اللي بيسجل؟
        UserAccount creator = (currentUserId != null)
                ? userRepository.findById(currentUserId).orElse(null)
                : null;

        // 8. إنشاء السجل
        StaffAttendance attendance = StaffAttendance.builder()
                .staff(staff)
                .attendanceDate(dto.getAttendanceDate())
                .shiftType(dto.getShiftType())
                .shiftPrice(price)
                .status("Present")
                .flagged(false)
                .notes(dto.getNotes())
                .createdBy(creator)
                .build();

        StaffAttendance saved = attendanceRepository.save(attendance);

        log.info("تم تسجيل حضور — موظف [{}] — تاريخ [{}] — شيفت [{}] — سعر [{}]",
                staffId, dto.getAttendanceDate(), dto.getShiftType(), price);

        return mapToDTO(saved);
    }

    // ═══════════════════════════════════════════════════════════
    //  4. حذف حضور
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional
    public void deleteAttendance(Integer attendanceId) {
        StaffAttendance attendance = attendanceRepository.findById(attendanceId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "سجل الحضور غير موجود: " + attendanceId));
        attendanceRepository.delete(attendance);
        log.info("تم حذف سجل حضور رقم [{}]", attendanceId);
    }

    // ═══════════════════════════════════════════════════════════
    //  Mapper
    // ═══════════════════════════════════════════════════════════
    private StaffAttendanceResponseDTO mapToDTO(StaffAttendance a) {
        String createdBy = null;
        if (a.getCreatedBy() != null) {
            try { createdBy = a.getCreatedBy().getUsername(); }
            catch (Exception e) { createdBy = null; }
        }

        return StaffAttendanceResponseDTO.builder()
                .attendanceId(a.getAttendanceId())
                .attendanceDate(a.getAttendanceDate())
                .shiftType(a.getShiftType())
                .shiftTypeLabel(shiftTypeArabic(a.getShiftType()))
                .shiftPrice(a.getShiftPrice())
                .status(a.getStatus())
                .flagged(a.isFlagged())
                .notes(a.getNotes())
                .createdAt(a.getCreatedAt())
                .createdByUsername(createdBy)
                .build();
    }

    private String shiftTypeArabic(ShiftType type) {
        if (type == null) return "—";
        return switch (type) {
            case MORNING -> "صباحي";
            case MID     -> "وضي";
            case NIGHT   -> "مسائي";
        };
    }
}