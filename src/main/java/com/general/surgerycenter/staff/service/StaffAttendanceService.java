package com.general.surgerycenter.staff.service;

import com.general.surgerycenter.staff.dto.AddAttendanceRequestDTO;
import com.general.surgerycenter.staff.dto.StaffAttendanceResponseDTO;
import com.general.surgerycenter.staff.dto.StaffAttendanceSummaryDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;

public interface StaffAttendanceService {

    Page<StaffAttendanceResponseDTO> getAttendanceForStaff(
            Integer staffId, LocalDate from, LocalDate to, Pageable pageable);

    StaffAttendanceSummaryDTO getSummary(Integer staffId, LocalDate from, LocalDate to);

    StaffAttendanceResponseDTO addAttendance(
            Integer staffId, AddAttendanceRequestDTO dto, Integer currentUserId);

    void deleteAttendance(Integer attendanceId);
}