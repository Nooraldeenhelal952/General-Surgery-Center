package com.general.surgerycenter.surgery.dto;

import com.general.surgerycenter.surgery.entity.Roleinsurgery;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SurgeryStaffResponseDTO {

    private Integer assignmentId;

    // ─── بيانات الموظف (لو موجود) ───
    private Integer staffId;
    private String staffFullName;

    // ─── بيانات الدكتور (لو موجود) ✨ جديد ───
    private Integer doctorId;
    private String doctorFullName;

    private Roleinsurgery role;
}