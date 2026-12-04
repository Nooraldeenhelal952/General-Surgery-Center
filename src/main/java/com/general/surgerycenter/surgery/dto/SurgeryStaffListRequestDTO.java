package com.general.surgerycenter.surgery.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SurgeryStaffListRequestDTO {

    @NotEmpty(message = "قائمة الطاقم مطلوبة")
    @Valid
    private List<SurgeryStaffRequestDTO> staffList;

    private Integer anesthesiaTypeId;
}