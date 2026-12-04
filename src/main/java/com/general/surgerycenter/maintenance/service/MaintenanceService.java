package com.general.surgerycenter.maintenance.service;

import com.general.surgerycenter.maintenance.dto.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;

public interface MaintenanceService {

    MaintenanceResponseDTO create(MaintenanceRequestDTO dto);

    MaintenanceResponseDTO update(Integer id, MaintenanceRequestDTO dto);

    void delete(Integer id);

    MaintenanceResponseDTO getById(Integer id);

    Page<MaintenanceResponseDTO> list(LocalDate from, LocalDate to,
                                      String type, Integer roomId,
                                      Pageable pageable);

    MaintenanceSummaryDTO getSummary(LocalDate from, LocalDate to);
}