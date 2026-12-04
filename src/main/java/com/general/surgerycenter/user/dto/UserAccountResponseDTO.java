package com.general.surgerycenter.user.dto;

import com.general.surgerycenter.user.entity.UserRole;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserAccountResponseDTO {

    private Integer userId;
    private String username;
    private UserRole role;          // ✅ موجود مسبقاً
    private Boolean isActive;
    private LocalDateTime lastLoginDate;

    private Integer staffId;
    private String staffFullName;
    private String staffPhone;
}