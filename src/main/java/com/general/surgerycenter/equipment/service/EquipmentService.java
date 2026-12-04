package com.general.surgerycenter.equipment.service;

import com.general.surgerycenter.equipment.entity.Equipment;
import com.general.surgerycenter.equipment.entity.EquipmentStatus;
import com.general.surgerycenter.equipment.request.EquipmentRequestDTO;
import com.general.surgerycenter.equipment.response.EquipmentResponseDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface EquipmentService {

    EquipmentResponseDTO createEquipment(EquipmentRequestDTO dto);

    EquipmentResponseDTO updateEquipment(Integer equipmentId, EquipmentRequestDTO dto);

    /**
     * ✅ معدّل: بياخد minutesUsed ويحسب التكلفة الفعلية
     */
    void attachEquipmentUsage(Integer invoiceId, Integer equipmentId, Integer minutesUsed);

    /**
     * ✅ معدّل: بيرجع DTO بدل Entity
     */
    Page<EquipmentResponseDTO> searchEquipment(String name, String type, String serialNumber,
                                               EquipmentStatus status, Pageable pageable);

    Equipment getEquipmentById(Integer equipmentId);

    /**
     * ✅ جديد: جلب DTO مباشرة
     */
    EquipmentResponseDTO getEquipmentDTOById(Integer equipmentId);

    List<EquipmentResponseDTO> searchLite(String query, Integer limit);
}