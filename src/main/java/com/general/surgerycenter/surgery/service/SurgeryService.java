package com.general.surgerycenter.surgery.service;

import com.general.surgerycenter.surgery.dto.*;
import com.general.surgerycenter.surgery.entity.SurgeryPhase;
import com.general.surgerycenter.surgery.entity.SurgeryStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface SurgeryService {

    SurgeryResponseDTO createSurgery(SurgeryRequestDTO dto);

    SurgeryResponseDTO startSurgery(Integer surgeryId);

    /**
     * ✨ جديد: بدء إفاقة مباشرة (بدون إجراء عملية)
     * ينقل العملية من PHASE_ONE → PHASE_THREE مباشرة
     * مع تحرير غرفة العمليات واحتلال غرفة الإفاقة
     */
    SurgeryResponseDTO startDirectRecovery(Integer surgeryId, Integer recoveryRoomId,
                                           SurgeryStaffListRequestDTO request);

    SurgeryResponseDTO finishSurgery(Integer surgeryId, Integer recoveryRoomId,
                                     SurgeryStaffListRequestDTO request);

    SurgeryResponseDTO completePhaseThree(Integer surgeryId,
                                          List<SurgeryStaffRequestDTO> staffList);

    void cancelSurgery(Integer surgeryId, String reason);

    SurgeryResponseDTO getSurgeryById(Integer surgeryId);

    List<SurgeryStaffResponseDTO> getSurgeryStaff(Integer surgeryId);

    int deleteAllCancelledSurgeries();

    SurgeryResponseDTO restoreCancelledSurgery(Integer surgeryId);

    void deleteCancelledSurgery(Integer surgeryId);

    SurgeryResponseDTO softDeleteCompletedSurgery(Integer surgeryId);

    SurgeryResponseDTO restoreDeletedSurgery(Integer surgeryId);

    void permanentDeleteSurgery(Integer surgeryId);

    Page<SurgeryResponseDTO> getActiveSurgeries(Pageable pageable);

    Page<SurgeryResponseDTO> searchSurgeries(
            Integer surgeryId,
            String patientName,
            String doctorName,
            Integer surgeryTypeId,
            Integer operationRoomId,
            LocalDate surgeryDateFrom,
            LocalDate surgeryDateTo,
            SurgeryStatus status,
            SurgeryPhase phase,
            Boolean showDeleted,
            Pageable pageable);

    Page<SurgerySummaryDTO> searchSummariesByPhases(
            List<SurgeryPhase> phases,
            boolean showDeleted,
            Integer surgeryId,
            String patientName,
            String doctorName,
            Pageable pageable);
}