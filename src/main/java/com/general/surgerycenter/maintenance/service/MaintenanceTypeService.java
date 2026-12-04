package com.general.surgerycenter.maintenance.service;

import com.general.surgerycenter.maintenance.dto.*;

import java.util.List;

public interface MaintenanceTypeService {

    MaintenanceTypeResponseDTO create(MaintenanceTypeRequestDTO dto);

    MaintenanceTypeResponseDTO update(Integer id, MaintenanceTypeRequestDTO dto);

    void delete(Integer id);

    MaintenanceTypeResponseDTO getById(Integer id);

    List<MaintenanceTypeResponseDTO> listAll(boolean onlyActive);
}