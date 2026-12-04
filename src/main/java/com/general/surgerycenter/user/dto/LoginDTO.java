package com.general.surgerycenter.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LoginDTO {

    @NotBlank(message = "اسم المستخدم مطلوب")
    @Size(max = 50, message = "اسم المستخدم لا يزيد عن 50 حرف")
    private String username;

    @NotBlank(message = "كلمة المرور مطلوبة")
    private String password;
}