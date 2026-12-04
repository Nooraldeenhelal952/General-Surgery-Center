package com.general.surgerycenter.user.service;

import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.audit.entity.AuditLog;
import com.general.surgerycenter.audit.repository.AuditLogRepository;
import com.general.surgerycenter.audit.service.AuditService;
import com.general.surgerycenter.audit.util.RequestInfoExtractor;
import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.entity.StaffType;
import com.general.surgerycenter.staff.exception.StaffNotFoundException;
import com.general.surgerycenter.staff.repository.StaffAttendanceRepository;
import com.general.surgerycenter.staff.repository.StaffRepository;
import com.general.surgerycenter.user.dto.UserAccountRequestDTO;
import com.general.surgerycenter.user.dto.UserAccountResponseDTO;
import com.general.surgerycenter.user.dto.UserAccountMapper;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.entity.UserRole;
import com.general.surgerycenter.user.exception.InvalidCredentialsException;
import com.general.surgerycenter.user.exception.StaffCannotHaveUserException;
import com.general.surgerycenter.user.exception.UserHasAuditLogsException;
import com.general.surgerycenter.user.exception.UserInactiveException;
import com.general.surgerycenter.user.exception.UserNotFoundException;
import com.general.surgerycenter.user.exception.UsernameAlreadyExistsException;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import com.general.surgerycenter.user.specification.UserSpecification;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserAccountServiceImpl implements UserAccountService {

    private final UserAccountRepository userRepository;
    private final StaffRepository staffRepository;
    private final UserAccountMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;
    private final AuditLogRepository auditLogRepository;     // ← من audit.repository
    private final StaffAttendanceRepository staffAttendanceRepository;
    private final AuditService auditService;                  // ← جديد

    // ═══════════════════════════════════════════════════════
    //  Helpers
    // ═══════════════════════════════════════════════════════

    private void validateStaffCanHaveUser(Staff staff) {
        if (staff == null) {
            throw new StaffNotFoundException("الموظف غير موجود");
        }
        StaffType allowedType = staff.getStaffType();
        boolean isAllowed;
        try {
            UserRole.valueOf(allowedType.name());
            isAllowed = true;
        } catch (IllegalArgumentException e) {
            isAllowed = allowedType == StaffType.ADMIN ||
                    allowedType == StaffType.ACCOUNTANT ||
                    allowedType == StaffType.RECEPTIONIST ||
                    allowedType == StaffType.STOREKEEPER;
        }
        if (!isAllowed) {
            throw new StaffCannotHaveUserException(
                    "فقط الموظفين الإداريين (ADMIN, ACCOUNTANT, RECEPTIONIST, STOREKEEPER) يمكنهم امتلاك حساب مستخدم. النوع الحالي: " + allowedType
            );
        }
    }

    private UserRole getRoleFromStaffType(StaffType staffType) {
        try {
            return UserRole.valueOf(staffType.name());
        } catch (IllegalArgumentException e) {
            switch (staffType) {
                case ADMIN:        return UserRole.ADMIN;
                case ACCOUNTANT:   return UserRole.ACCOUNTANT;
                case RECEPTIONIST: return UserRole.RECEPTIONIST;
                case STOREKEEPER:  return UserRole.STOREKEEPER;
                default: throw new StaffCannotHaveUserException(
                        "نوع الموظف غير مدعوم: " + staffType
                );
            }
        }
    }

    private String truncateUA(String s) {
        return s == null ? null : (s.length() <= 300 ? s : s.substring(0, 300));
    }

    private String truncateErr(String s) {
        return s == null ? null : (s.length() <= 500 ? s : s.substring(0, 500));
    }

    // ═══════════════════════════════════════════════════════
    //  Create / Update
    // ═══════════════════════════════════════════════════════

    @Override
    @Transactional
    public UserAccountResponseDTO createUser(UserAccountRequestDTO dto) {
        if (dto.getPassword() == null || dto.getPassword().trim().isEmpty()) {
            throw new IllegalArgumentException("كلمة المرور مطلوبة للإضافة");
        }
        if (userRepository.existsByUsername(dto.getUsername())) {
            throw new UsernameAlreadyExistsException("اسم المستخدم موجود بالفعل");
        }
        Staff staff = null;
        if (dto.getStaffId() != null) {
            staff = staffRepository.findById(dto.getStaffId())
                    .orElseThrow(() -> new StaffNotFoundException(
                            "الموظف غير موجود برقم: " + dto.getStaffId()));
            validateStaffCanHaveUser(staff);
            if (userRepository.findByStaff_StaffId(dto.getStaffId()).isPresent()) {
                throw new IllegalArgumentException("هذا الموظف لديه حساب بالفعل");
            }
        }
        UserAccount user = userMapper.toEntity(dto, staff);
        if (staff != null) {
            user.setRole(getRoleFromStaffType(staff.getStaffType()));
        }
        user.setPassword(passwordEncoder.encode(dto.getPassword()));
        UserAccount saved = userRepository.save(user);
        return userMapper.toResponseDTO(saved);
    }

    @Override
    @Transactional
    public UserAccountResponseDTO updateUser(Integer userId, UserAccountRequestDTO dto) {
        UserAccount existing = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود"));

        if (dto.getUsername() != null && !existing.getUsername().equals(dto.getUsername())) {
            if (userRepository.existsByUsername(dto.getUsername())) {
                throw new UsernameAlreadyExistsException("اسم المستخدم موجود بالفعل");
            }
            existing.setUsername(dto.getUsername());
        }
        if (dto.getPassword() != null && !dto.getPassword().trim().isEmpty()) {
            existing.setPassword(passwordEncoder.encode(dto.getPassword()));
        }
        if (dto.getIsActive() != null) {
            existing.setIsActive(dto.getIsActive());
        }
        if (dto.getStaffId() != null) {
            Staff staff = staffRepository.findById(dto.getStaffId())
                    .orElseThrow(() -> new StaffNotFoundException(
                            "الموظف غير موجود برقم: " + dto.getStaffId()));
            validateStaffCanHaveUser(staff);
            userRepository.findByStaff_StaffId(dto.getStaffId())
                    .ifPresent(otherUser -> {
                        if (!otherUser.getUserId().equals(userId)) {
                            throw new IllegalArgumentException("هذا الموظف مرتبط بحساب آخر");
                        }
                    });
            existing.setStaff(staff);
            existing.setRole(getRoleFromStaffType(staff.getStaffType()));
        }
        UserAccount updated = userRepository.save(existing);
        return userMapper.toResponseDTO(updated);
    }

    @Override
    @Transactional
    public void changePassword(Integer userId, String oldPassword, String newPassword) {
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود"));
        if (!passwordEncoder.matches(oldPassword, user.getPassword())) {
            throw new IllegalArgumentException("كلمة المرور الحالية غير صحيحة");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    // ═══════════════════════════════════════════════════════
    //  Delete
    // ═══════════════════════════════════════════════════════

    @Override
    @Transactional
    public void deleteUser(Integer userId) {
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود"));
        user.setIsActive(false);
        userRepository.save(user);
    }

    @Override
    @Transactional
    public void hardDeleteUser(Integer userId) {
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود"));

        // ✅ بعد توحيد الـ AuditLog — بقى existsByUserId
        if (auditLogRepository.existsByUserId(userId)) {
            throw new UserHasAuditLogsException(
                    "لا يمكن الحذف النهائي: يوجد سجلات تدقيق (Audit Logs) مرتبطة بهذا المستخدم. " +
                            "استخدم خيار التعطيل بدلاً من ذلك."
            );
        }
        staffAttendanceRepository.nullifyCreatedByForUser(userId);
        userRepository.delete(user);
        log.info("تم الحذف النهائي للمستخدم [{}] — username [{}]", userId, user.getUsername());
    }

    // ═══════════════════════════════════════════════════════
    //  Read
    // ═══════════════════════════════════════════════════════

    @Override
    @Transactional(readOnly = true)
    public UserAccountResponseDTO getUserById(Integer userId) {
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود"));
        return userMapper.toResponseDTO(user);
    }

    @Override
    @Transactional(readOnly = true)
    public UserAccountResponseDTO getUserByUsername(String username) {
        UserAccount user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود"));
        return userMapper.toResponseDTO(user);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<UserAccountResponseDTO> getAllUsers(Pageable pageable) {
        return userRepository.findAll(pageable)
                .map(userMapper::toResponseDTO);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserAccountResponseDTO> getUsersByRole(UserRole role) {
        return userRepository.findByRole(role)
                .stream()
                .map(userMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserAccountResponseDTO> getActiveUsers() {
        return userRepository.findByIsActive(true)
                .stream()
                .map(userMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    // ═══════════════════════════════════════════════════════
    //  Assign / Unassign Staff
    // ═══════════════════════════════════════════════════════

    @Override
    @Transactional
    public UserAccountResponseDTO assignStaffToUser(Integer userId, Integer staffId) {
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود"));
        Staff staff = staffRepository.findById(staffId)
                .orElseThrow(() -> new StaffNotFoundException("الموظف غير موجود برقم: " + staffId));
        validateStaffCanHaveUser(staff);
        if (userRepository.findByStaff_StaffId(staffId).isPresent()) {
            throw new IllegalArgumentException("هذا الموظف مرتبط بحساب آخر");
        }
        user.setStaff(staff);
        user.setRole(getRoleFromStaffType(staff.getStaffType()));
        UserAccount updated = userRepository.save(user);
        return userMapper.toResponseDTO(updated);
    }

    @Override
    @Transactional
    public UserAccountResponseDTO unassignStaffFromUser(Integer userId) {
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود"));
        user.setStaff(null);
        UserAccount updated = userRepository.save(user);
        return userMapper.toResponseDTO(updated);
    }

    // ═══════════════════════════════════════════════════════
    //  Login — يدوي بالكامل (نجاح + فشل)
    // ═══════════════════════════════════════════════════════

    @Override
    @Transactional
    public UserAccountResponseDTO login(String username, String password,
                                        HttpServletRequest request,
                                        HttpServletResponse response) {
        try {
            UserAccount user = userRepository.findByUsername(username)
                    .orElseThrow(() -> new InvalidCredentialsException(
                            "اسم المستخدم أو كلمة المرور غير صحيحة"));

            if (!Boolean.TRUE.equals(user.getIsActive())) {
                throw new UserInactiveException("الحساب غير نشط، يرجى التواصل مع الإدارة");
            }

            try {
                UsernamePasswordAuthenticationToken authToken =
                        new UsernamePasswordAuthenticationToken(username, password);
                Authentication authentication = authenticationManager.authenticate(authToken);

                SecurityContext context = SecurityContextHolder.createEmptyContext();
                context.setAuthentication(authentication);
                SecurityContextHolder.setContext(context);
                securityContextRepository.saveContext(context, request, response);

                user.setLastLoginDate(LocalDateTime.now());
                userRepository.save(user);

                // ✅ تسجيل النجاح — يدوي هنا (مش في aspect) عشان نضمن الـ username
                auditService.log(AuditLog.builder()
                        .userId(user.getUserId())
                        .username(user.getUsername())
                        .role(user.getRole())
                        .action(AuditAction.LOGIN)
                        .entityType("UserAccount")
                        .entityId(user.getUserId())
                        .description("تسجيل دخول ناجح")
                        .ipAddress(RequestInfoExtractor.clientIp())
                        .userAgent(truncateUA(RequestInfoExtractor.userAgent()))
                        .success(true)
                        .build());

                return userMapper.toResponseDTO(user);

            } catch (AuthenticationException e) {
                throw new InvalidCredentialsException("اسم المستخدم أو كلمة المرور غير صحيحة");
            }

        } catch (RuntimeException ex) {
            // ✅ تسجيل الفشل — بنعرف الـ username اللي حاول يدخل
            auditService.log(AuditLog.builder()
                    .username(username)
                    .action(AuditAction.LOGIN)
                    .entityType("UserAccount")
                    .description("محاولة تسجيل دخول فاشلة")
                    .ipAddress(RequestInfoExtractor.clientIp())
                    .userAgent(truncateUA(RequestInfoExtractor.userAgent()))
                    .success(false)
                    .errorMessage(truncateErr(ex.getMessage()))
                    .build());
            throw ex;
        }
    }

    // ═══════════════════════════════════════════════════════
    //  Search
    // ═══════════════════════════════════════════════════════

    @Override
    @Transactional(readOnly = true)
    public Page<UserAccountResponseDTO> searchUsers(Integer id, String username, UserRole role,
                                                    Pageable pageable) {
        Specification<UserAccount> spec = UserSpecification.filterByCriteria(id, username, role, null);
        Page<UserAccount> page = userRepository.findAll(spec, pageable);

        Set<Integer> staffIds = page.getContent().stream()
                .filter(u -> u.getStaff() != null)
                .map(u -> u.getStaff().getStaffId())
                .collect(Collectors.toSet());

        if (!staffIds.isEmpty()) {
            staffRepository.findAllById(staffIds);
        }

        return page.map(userMapper::toResponseDTO);
    }
}