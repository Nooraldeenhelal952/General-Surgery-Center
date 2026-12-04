package com.general.surgerycenter.staff.service;

import com.general.surgerycenter.staff.dto.StaffMapper;
import com.general.surgerycenter.staff.dto.StaffRequestDTO;
import com.general.surgerycenter.staff.dto.StaffResponseDTO;
import com.general.surgerycenter.staff.dto.StaffSalaryMapper;
import com.general.surgerycenter.staff.dto.StaffSalaryResponseDTO;
import com.general.surgerycenter.staff.entity.Qualification;
import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.entity.StaffType;
import com.general.surgerycenter.staff.exception.StaffDuplicateNationalIdException;
import com.general.surgerycenter.staff.exception.StaffDuplicatePhoneException;
import com.general.surgerycenter.staff.exception.StaffNotFoundException;
import com.general.surgerycenter.staff.repository.StaffAttendanceRepository;
import com.general.surgerycenter.staff.repository.StaffRepository;
import com.general.surgerycenter.staff.repository.StaffSalaryRepository;
import com.general.surgerycenter.staff.specification.StaffSpecification;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.entity.UserRole;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class StaffServiceImpl implements StaffService {

    private final StaffRepository staffRepository;
    private final StaffMapper staffMapper;
    private final UserAccountRepository userAccountRepository;
    private final StaffSalaryRepository staffSalaryRepository;
    private final StaffSalaryMapper staffSalaryMapper;
    private final StaffAttendanceRepository staffAttendanceRepository;

    // ═══════════════════════════════════════════════════════════
    //  العمليات الأساسية
    // ═══════════════════════════════════════════════════════════

    @Override
    @Transactional
    public StaffResponseDTO saveStaff(StaffRequestDTO dto) {
        staffRepository.findByStaffNationalID(dto.getStaffNationalID())
                .ifPresent(existing -> {
                    throw new StaffDuplicateNationalIdException(
                            "الرقم القومي " + dto.getStaffNationalID() +
                                    " مسجل بالفعل للموظف: " + existing.getStaffFullName() +
                                    " (ID: " + existing.getStaffId() + ")" +
                                    " — استخدم رقمًا قوميًا مختلفًا."
                    );
                });

        staffRepository.findByStaffPhone(dto.getStaffPhone())
                .ifPresent(existing -> {
                    throw new StaffDuplicatePhoneException(
                            "رقم الهاتف " + dto.getStaffPhone() +
                                    " مسجل بالفعل للموظف: " + existing.getStaffFullName() +
                                    " (ID: " + existing.getStaffId() + ")" +
                                    " — استخدم رقم هاتف مختلفًا أو عدّل بيانات الموظف الموجود."
                    );
                });

        Staff staff = staffMapper.toEntity(dto);
        if (staff.getIsActive() == null) {
            staff.setIsActive(true);
        }

        Staff saved;
        try {
            saved = staffRepository.saveAndFlush(staff);
        } catch (DataIntegrityViolationException e) {
            String rootMsg = e.getRootCause() != null ? e.getRootCause().getMessage() : "";
            if (rootMsg.contains("staff_phone")) {
                throw new StaffDuplicatePhoneException(
                        "رقم الهاتف " + dto.getStaffPhone() + " مسجل مسبقاً — حاول مرة أخرى."
                );
            } else if (rootMsg.contains("staff_national_id")) {
                throw new StaffDuplicateNationalIdException(
                        "الرقم القومي " + dto.getStaffNationalID() + " مسجل مسبقاً — حاول مرة أخرى."
                );
            }
            throw new StaffDuplicateNationalIdException(
                    "تعارض في البيانات: الرقم القومي أو الهاتف مسجل مسبقاً — حاول مرة أخرى."
            );
        }

        StaffResponseDTO response = staffMapper.toResponseDTO(saved);
        response.setCurrentSalary(fetchCurrentSalaryForOne(saved.getStaffId()));
        return response;
    }

    @Override
    @Transactional
    public StaffResponseDTO updateStaff(Integer id, StaffRequestDTO dto) {
        Staff existing = staffRepository.findById(id)
                .orElseThrow(() -> new StaffNotFoundException("الموظف غير موجود"));

        if (dto.getStaffNationalID() != null &&
                !existing.getStaffNationalID().equals(dto.getStaffNationalID())) {
            staffRepository.findByStaffNationalID(dto.getStaffNationalID())
                    .ifPresent(other -> {
                        throw new StaffDuplicateNationalIdException(
                                "الرقم القومي " + dto.getStaffNationalID() +
                                        " مسجل بالفعل للموظف: " + other.getStaffFullName() +
                                        " (ID: " + other.getStaffId() + ")" +
                                        " — استخدم رقمًا قوميًا مختلفًا."
                        );
                    });
        }

        if (dto.getStaffPhone() != null &&
                !existing.getStaffPhone().equals(dto.getStaffPhone())) {
            staffRepository.findByStaffPhone(dto.getStaffPhone())
                    .ifPresent(other -> {
                        throw new StaffDuplicatePhoneException(
                                "رقم الهاتف " + dto.getStaffPhone() +
                                        " مسجل بالفعل للموظف: " + other.getStaffFullName() +
                                        " (ID: " + other.getStaffId() + ")" +
                                        " — استخدم رقم هاتف مختلفًا."
                        );
                    });
        }

        StaffType oldType = existing.getStaffType();
        staffMapper.updateEntityFromDTO(dto, existing);

        Staff updated;
        try {
            updated = staffRepository.saveAndFlush(existing);
        } catch (DataIntegrityViolationException e) {
            String rootMsg = e.getRootCause() != null ? e.getRootCause().getMessage() : "";
            if (rootMsg.contains("staff_phone")) {
                throw new StaffDuplicatePhoneException(
                        "رقم الهاتف " + dto.getStaffPhone() + " مسجل مسبقاً — حاول مرة أخرى."
                );
            } else if (rootMsg.contains("staff_national_id")) {
                throw new StaffDuplicateNationalIdException(
                        "الرقم القومي " + dto.getStaffNationalID() + " مسجل مسبقاً — حاول مرة أخرى."
                );
            }
            throw new StaffDuplicateNationalIdException(
                    "تعارض في البيانات: الرقم القومي أو الهاتف مسجل مسبقاً — حاول مرة أخرى."
            );
        }

        StaffType newType = updated.getStaffType();
        if (oldType != newType) {
            syncUserRoleForStaff(updated.getStaffId(), newType);
        }

        StaffResponseDTO response = staffMapper.toResponseDTO(updated);
        response.setCurrentSalary(fetchCurrentSalaryForOne(updated.getStaffId()));
        return response;
    }

    /**
     * مزامنة role المستخدم مع نوع الموظف الجديد:
     * - لو النوع الجديد إداري (ADMIN/ACCOUNTANT/RECEPTIONIST/STOREKEEPER)
     *   → يتحدث role المستخدم + إعادة تفعيله (لو كان معطّل)
     * - لو النوع الجديد طاقم طبي (OPERATIONS_NURSE/...)
     *   → يتعطل الحساب (مفيش role مطابق)
     *
     * ✅ FIX: الحالة الثانية كانت بتعطّل الحساب للأبد. لو رجع لنوع إداري،
     *         الحساب كان بيفضل معطّل → محتاج تدخل يدوي.
     *         الآن: بنعيد تفعيله تلقائياً.
     */
    private void syncUserRoleForStaff(Integer staffId, StaffType newType) {
        Optional<UserAccount> userOpt = userAccountRepository.findByStaff_StaffId(staffId);
        if (userOpt.isEmpty()) return;

        UserAccount user = userOpt.get();
        try {
            UserRole newRole = UserRole.valueOf(newType.name());
            user.setRole(newRole);
            user.setIsActive(true);   // ✅ FIX: إعادة تفعيل تلقائية
            userAccountRepository.save(user);
            log.info("تمت مزامنة role المستخدم [{}] → [{}] (حساب مفعّل)",
                    user.getUserId(), newRole);
        } catch (IllegalArgumentException e) {
            log.warn("الموظف [{}] تغيّر لنوع غير إداري [{}] — جاري تعطيل الحساب",
                    staffId, newType);
            user.setIsActive(false);
            userAccountRepository.save(user);
        }
    }

    @Override
    @Transactional
    public void deleteStaff(Integer id) {
        Staff staff = staffRepository.findById(id)
                .orElseThrow(() -> new StaffNotFoundException("الموظف غير موجود"));
        staff.setIsActive(false);
        staffRepository.save(staff);

        userAccountRepository.findByStaff_StaffId(id).ifPresent(user -> {
            user.setIsActive(false);
            userAccountRepository.save(user);
            log.info("تم تعطيل حساب المستخدم [{}] المرتبط بالموظف [{}]",
                    user.getUserId(), id);
        });
    }

    @Override
    @Transactional
    public void hardDeleteStaff(Integer id) {
        Staff staff = staffRepository.findById(id)
                .orElseThrow(() -> new StaffNotFoundException("الموظف غير موجود"));

        staffAttendanceRepository.deleteByStaffId(id);

        userAccountRepository.findByStaff_StaffId(id).ifPresent(user -> {
            user.setStaff(null);
            user.setIsActive(false);
            userAccountRepository.save(user);
            log.info("تم فصل حساب المستخدم [{}] عن الموظف المحذوف [{}]",
                    user.getUserId(), id);
        });

        staffRepository.delete(staff);
        log.info("تم الحذف النهائي للموظف [{}] — {}", id, staff.getStaffFullName());
    }

    // ═══════════════════════════════════════════════════════════
    //  القراءة
    // ═══════════════════════════════════════════════════════════

    @Override
    @Transactional(readOnly = true)
    public StaffResponseDTO getStaffById(Integer id) {
        Staff staff = staffRepository.findById(id)
                .orElseThrow(() -> new StaffNotFoundException("الموظف غير موجود"));
        StaffResponseDTO dto = staffMapper.toResponseDTO(staff);
        dto.setCurrentSalary(fetchCurrentSalaryForOne(id));
        return dto;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<StaffResponseDTO> getAllStaff(Pageable pageable) {
        Page<Staff> staffPage = staffRepository.findAll(pageable);
        Map<Integer, StaffSalaryResponseDTO> salaryMap = fetchCurrentSalariesMap(
                staffPage.getContent().stream().map(Staff::getStaffId).toList());

        return staffPage.map(staff -> {
            StaffResponseDTO dto = staffMapper.toResponseDTO(staff);
            dto.setCurrentSalary(salaryMap.get(staff.getStaffId()));
            return dto;
        });
    }

    @Override
    @Transactional(readOnly = true)
    public List<StaffResponseDTO> getActiveStaff() {
        List<Staff> staffList = staffRepository.findByIsActiveTrue();
        Map<Integer, StaffSalaryResponseDTO> salaryMap = fetchCurrentSalariesMap(
                staffList.stream().map(Staff::getStaffId).toList());
        return staffList.stream().map(staff -> {
            StaffResponseDTO dto = staffMapper.toResponseDTO(staff);
            dto.setCurrentSalary(salaryMap.get(staff.getStaffId()));
            return dto;
        }).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<StaffResponseDTO> getStaffByType(StaffType staffType) {
        List<Staff> staffList = staffRepository.findByStaffType(staffType);
        Map<Integer, StaffSalaryResponseDTO> salaryMap = fetchCurrentSalariesMap(
                staffList.stream().map(Staff::getStaffId).toList());
        return staffList.stream().map(staff -> {
            StaffResponseDTO dto = staffMapper.toResponseDTO(staff);
            dto.setCurrentSalary(salaryMap.get(staff.getStaffId()));
            return dto;
        }).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<StaffResponseDTO> getStaffByTypeAndActive(StaffType staffType, Boolean isActive) {
        List<Staff> staffList = staffRepository.findByStaffTypeAndIsActive(staffType, isActive);
        Map<Integer, StaffSalaryResponseDTO> salaryMap = fetchCurrentSalariesMap(
                staffList.stream().map(Staff::getStaffId).toList());
        return staffList.stream().map(staff -> {
            StaffResponseDTO dto = staffMapper.toResponseDTO(staff);
            dto.setCurrentSalary(salaryMap.get(staff.getStaffId()));
            return dto;
        }).collect(Collectors.toList());
    }

    @Override
    public boolean existsByNationalId(String nationalId) {
        return staffRepository.existsByStaffNationalID(nationalId);
    }

    @Override
    public boolean existsByPhone(String phone) {
        return staffRepository.existsByStaffPhone(phone);
    }

    // ═══════════════════════════════════════════════════════════
    //  البحث
    // ═══════════════════════════════════════════════════════════

    @Override
    @Transactional(readOnly = true)
    public Page<StaffResponseDTO> searchStaff(
            Integer id,
            String name,
            String phone,
            String nationalId,
            LocalDate dateOfBirth,
            StaffType staffType,
            BigDecimal minMorningSalary,
            BigDecimal minMidSalary,
            BigDecimal minNightSalary,
            Boolean isActive,
            Qualification qualification,
            String syndicateNumber,
            LocalDate hireDateFrom,
            LocalDate hireDateTo,
            String emergencyContactName,
            String emergencyContactPhone,
            LocalDate licenseExpiryFrom,
            LocalDate licenseExpiryTo,
            Integer fromAge,
            Integer toAge,
            Pageable pageable) {

        Page<Staff> staffPage = staffRepository.findAll(
                StaffSpecification.filterStaffs(
                        id, name, phone, nationalId, dateOfBirth,
                        staffType, minMorningSalary, minMidSalary, minNightSalary, isActive,
                        qualification, syndicateNumber,
                        hireDateFrom, hireDateTo,
                        emergencyContactName, emergencyContactPhone,
                        licenseExpiryFrom, licenseExpiryTo,
                        fromAge, toAge
                ),
                pageable);

        Map<Integer, StaffSalaryResponseDTO> salaryMap = fetchCurrentSalariesMap(
                staffPage.getContent().stream().map(Staff::getStaffId).toList());

        return staffPage.map(staff -> {
            StaffResponseDTO dto = staffMapper.toResponseDTO(staff);
            dto.setCurrentSalary(salaryMap.get(staff.getStaffId()));
            return dto;
        });
    }

    @Override
    @Transactional(readOnly = true)
    public Page<StaffResponseDTO> getMedicalStaff(Pageable pageable) {
        List<StaffType> medicalTypes = Arrays.stream(StaffType.values())
                .filter(StaffType::isMedical)
                .toList();

        Specification<Staff> spec =
                (root, query, cb) -> root.get("staffType").in(medicalTypes);

        Page<Staff> staffPage = staffRepository.findAll(spec, pageable);

        Map<Integer, StaffSalaryResponseDTO> salaryMap = fetchCurrentSalariesMap(
                staffPage.getContent().stream().map(Staff::getStaffId).toList());

        return staffPage.map(staff -> {
            StaffResponseDTO dto = staffMapper.toResponseDTO(staff);
            dto.setCurrentSalary(salaryMap.get(staff.getStaffId()));
            return dto;
        });
    }

    // ═══════════════════════════════════════════════════════════
    //  Helpers
    // ═══════════════════════════════════════════════════════════

    private Map<Integer, StaffSalaryResponseDTO> fetchCurrentSalariesMap(
            Collection<Integer> staffIds) {
        if (staffIds == null || staffIds.isEmpty()) {
            return Map.of();
        }
        return staffSalaryRepository
                .findCurrentSalariesByStaffIds(staffIds, LocalDate.now())
                .stream()
                .collect(Collectors.toMap(
                        s -> s.getStaff().getStaffId(),
                        staffSalaryMapper::toResponseDTO,
                        (a, b) -> a
                ));
    }

    private StaffSalaryResponseDTO fetchCurrentSalaryForOne(Integer staffId) {
        Map<Integer, StaffSalaryResponseDTO> map = fetchCurrentSalariesMap(List.of(staffId));
        return map.get(staffId);
    }
}