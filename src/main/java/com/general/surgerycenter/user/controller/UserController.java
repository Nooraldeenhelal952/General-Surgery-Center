package com.general.surgerycenter.user.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.user.dto.UserAccountRequestDTO;
import com.general.surgerycenter.user.dto.UserAccountResponseDTO;
import com.general.surgerycenter.user.entity.UserRole;
import com.general.surgerycenter.user.service.UserAccountService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class UserController {

    @Autowired
    private UserAccountService userService;

    // ═══════════════════════════════════════════════════════
    //  ✍️ عمليات الكتابة — مع @Auditable
    // ═══════════════════════════════════════════════════════

    @PostMapping("/create")
    @Auditable(action = AuditAction.CREATE, entityType = "UserAccount",
            description = "إنشاء حساب مستخدم")
    public ResponseEntity<UserAccountResponseDTO> createUser(
            @Valid @RequestBody UserAccountRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.createUser(dto));
    }

    @PutMapping("/update/{userId}")
    @Auditable(action = AuditAction.UPDATE, entityType = "UserAccount",
            description = "تعديل حساب مستخدم", idParam = "userId")
    public ResponseEntity<UserAccountResponseDTO> updateUser(
            @PathVariable Integer userId,
            @Valid @RequestBody UserAccountRequestDTO dto) {
        return ResponseEntity.ok(userService.updateUser(userId, dto));
    }

    @DeleteMapping("/delete/{id}")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "UserAccount",
            description = "تعطيل حساب مستخدم", idParam = "id")
    public ResponseEntity<Map<String, Object>> deleteUser(@PathVariable Integer id) {
        userService.deleteUser(id);
        return ResponseEntity.ok(Map.of(
                "status", 200,
                "message", "تم تعطيل حساب المستخدم بنجاح",
                "userId", id
        ));
    }

    @DeleteMapping("/hard-delete/{id}")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "UserAccount",
            description = "حذف نهائي لحساب مستخدم", idParam = "id")
    public ResponseEntity<Map<String, Object>> hardDeleteUser(@PathVariable Integer id) {
        userService.hardDeleteUser(id);
        return ResponseEntity.ok(Map.of(
                "status", 200,
                "message", "تم الحذف النهائي للمستخدم بنجاح",
                "userId", id
        ));
    }

    @PatchMapping("/{userId}/assign-staff/{staffId}")
    @Auditable(action = AuditAction.UPDATE, entityType = "UserAccount",
            description = "ربط موظف بحساب مستخدم", idParam = "userId")
    public ResponseEntity<UserAccountResponseDTO> assignStaffToUser(
            @PathVariable Integer userId,
            @PathVariable Integer staffId) {
        return ResponseEntity.ok(userService.assignStaffToUser(userId, staffId));
    }

    @PatchMapping("/{userId}/unassign-staff")
    @Auditable(action = AuditAction.UPDATE, entityType = "UserAccount",
            description = "فك ربط الموظف من الحساب", idParam = "userId")
    public ResponseEntity<UserAccountResponseDTO> unassignStaffFromUser(
            @PathVariable Integer userId) {
        return ResponseEntity.ok(userService.unassignStaffFromUser(userId));
    }

    @PatchMapping("/{userId}/change-password")
    @Auditable(action = AuditAction.UPDATE, entityType = "UserAccount",
            description = "تغيير كلمة مرور مستخدم", idParam = "userId")
    public ResponseEntity<Void> changePassword(
            @PathVariable Integer userId,
            @RequestParam String oldPassword,
            @RequestParam String newPassword) {
        userService.changePassword(userId, oldPassword, newPassword);
        return ResponseEntity.ok().build();
    }

    // ═══════════════════════════════════════════════════════
    //  📖 قراءة — بدون @Auditable
    // ═══════════════════════════════════════════════════════

    @GetMapping("/search")
    public ResponseEntity<Page<UserAccountResponseDTO>> searchUsers(
            @RequestParam(required = false) Integer id,
            @RequestParam(required = false) String username,
            @RequestParam(required = false) UserRole role,
            @PageableDefault(size = 20, sort = "userId") Pageable pageable) {
        return ResponseEntity.ok(userService.searchUsers(id, username, role, pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserAccountResponseDTO> getUserById(@PathVariable Integer id) {
        return ResponseEntity.ok(userService.getUserById(id));
    }

    @GetMapping("/all")
    public ResponseEntity<Page<UserAccountResponseDTO>> getAllUsers(
            @PageableDefault(size = 20, sort = "userId") Pageable pageable) {
        return ResponseEntity.ok(userService.getAllUsers(pageable));
    }
}