// ==================== UserAccountMapper.java ====================
package com.general.surgerycenter.user.dto;

import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.entity.UserRole;
import org.springframework.stereotype.Component;

@Component
public class UserAccountMapper {

    public UserAccount toEntity(UserAccountRequestDTO dto, Staff staff) {
        if (dto == null) return null;

        // ✅ تحويل String إلى UserRole (مع التحقق من الصحة)
        UserRole role = null;
        if (dto.getRole() != null) {
            try {
                role = UserRole.valueOf(dto.getRole());
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("دور غير صالح: " + dto.getRole());
            }
        }

        return UserAccount.builder()
                .username(dto.getUsername())
                .password(dto.getPassword()) // سيتم تشفيرها في الخدمة
                .role(role)  // ✅ أصبح من النوع UserRole
                .staff(staff)
                .isActive(dto.getIsActive() != null ? dto.getIsActive() : true)
                .build();
    }

    public UserAccountResponseDTO toResponseDTO(UserAccount entity) {
        if (entity == null) return null;

        UserAccountResponseDTO dto = new UserAccountResponseDTO();
        dto.setUserId(entity.getUserId());
        dto.setUsername(entity.getUsername());
        dto.setRole(entity.getRole());
        dto.setIsActive(entity.getIsActive());
        dto.setLastLoginDate(entity.getLastLoginDate());

        if (entity.getStaff() != null) {
            dto.setStaffId(entity.getStaff().getStaffId());
            dto.setStaffFullName(entity.getStaff().getStaffFullName());
            dto.setStaffPhone(entity.getStaff().getStaffPhone());
        }

        return dto;
    }

    public void updateEntityFromDTO(UserAccountRequestDTO dto, UserAccount existing) {
        if (dto == null || existing == null) return;

        if (dto.getUsername() != null) {
            existing.setUsername(dto.getUsername());
        }
        if (dto.getPassword() != null) {
            existing.setPassword(dto.getPassword()); // يُشفر في الخدمة
        }
        if (dto.getRole() != null) {
            try {
                existing.setRole(UserRole.valueOf(dto.getRole()));
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("دور غير صالح: " + dto.getRole());
            }
        }
        // isActive يتم تحديثه في الخدمة
        // staff يتم تحديثه عبر خدمة منفصلة
    }
}