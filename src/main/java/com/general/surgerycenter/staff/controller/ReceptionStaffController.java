package com.general.surgerycenter.staff.controller;

import com.general.surgerycenter.staff.dto.StaffResponseDTO;
import com.general.surgerycenter.staff.service.StaffService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reception/staff")
@PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
@RequiredArgsConstructor
public class ReceptionStaffController {

    private final StaffService staffService;

    /**
     * الاستقبال يشوف الطاقم الطبي فقط (بدون رواتب — خصوصية)
     * paginated
     */
    @GetMapping("/medical")
    public ResponseEntity<Page<StaffResponseDTO>> getMedicalStaff(
            @PageableDefault(size = 20, sort = "staffId") Pageable pageable) {

        Page<StaffResponseDTO> page = staffService.getMedicalStaff(pageable);

        // ✅ إخفاء الراتب — الاستقبال مالوش علاقة بالرواتب
        Page<StaffResponseDTO> cleaned = page.map(dto -> {
            dto.setCurrentSalary(null);
            return dto;
        });

        return ResponseEntity.ok(cleaned);
    }
}