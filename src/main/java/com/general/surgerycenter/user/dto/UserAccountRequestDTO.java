package com.general.surgerycenter.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserAccountRequestDTO {

    @NotBlank(message = "اسم المستخدم مطلوب")
    @Size(max = 50, message = "اسم المستخدم لا يزيد عن 50 حرف")
    private String username;

    private String password;

    private String role;

    @NotNull(message = "رقم الموظف مطلوب")
    private Integer staffId;

    private Boolean isActive;
}