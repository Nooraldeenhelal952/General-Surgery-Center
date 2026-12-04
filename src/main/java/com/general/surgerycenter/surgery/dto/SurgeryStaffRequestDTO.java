package com.general.surgerycenter.surgery.dto;

import com.general.surgerycenter.surgery.entity.Roleinsurgery;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SurgeryStaffRequestDTO {

    // ✅ nullable — لو عضو الطاقم موظف (ممرض/عامل/فني تخدير)
    private Integer staffId;

    // ✨ جديد — لو عضو الطاقم دكتور (طبيب تخدير)
    private Integer doctorId;

    @NotNull(message = "الدور مطلوب")
    private Roleinsurgery role;
}