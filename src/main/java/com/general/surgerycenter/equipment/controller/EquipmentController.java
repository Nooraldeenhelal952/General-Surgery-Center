package com.general.surgerycenter.equipment.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.equipment.entity.EquipmentStatus;
import com.general.surgerycenter.equipment.request.AttachEquipmentRequestDTO;
import com.general.surgerycenter.equipment.request.EquipmentRequestDTO;
import com.general.surgerycenter.equipment.response.EquipmentResponseDTO;
import com.general.surgerycenter.equipment.service.EquipmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/equipments")
@RequiredArgsConstructor
public class EquipmentController {

    private final EquipmentService equipmentService;

    @PostMapping("/create")
    @Auditable(action = AuditAction.CREATE, entityType = "Equipment",
            description = "إضافة جهاز جديد")
    public ResponseEntity<EquipmentResponseDTO> createEquipment(
            @Valid @RequestBody EquipmentRequestDTO dto) {
        EquipmentResponseDTO created = equipmentService.createEquipment(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/update/{equipmentId}")
    @Auditable(action = AuditAction.UPDATE, entityType = "Equipment",
            description = "تعديل بيانات جهاز", idParam = "equipmentId")
    public ResponseEntity<EquipmentResponseDTO> updateEquipment(
            @PathVariable Integer equipmentId,
            @Valid @RequestBody EquipmentRequestDTO dto) {
        EquipmentResponseDTO updated = equipmentService.updateEquipment(equipmentId, dto);
        return ResponseEntity.ok(updated);
    }

    @GetMapping("/{equipmentId}")
    public ResponseEntity<EquipmentResponseDTO> getEquipment(@PathVariable Integer equipmentId) {
        return ResponseEntity.ok(equipmentService.getEquipmentDTOById(equipmentId));
    }

    /**
     * ✅ معدّل: يستخدم DTO + minutesUsed
     */
    @PostMapping("/attach-usage")
    @Auditable(action = AuditAction.UPDATE, entityType = "Equipment",
            description = "ربط استخدام جهاز بفاتورة صرف")
    public ResponseEntity<String> attachEquipmentUsage(
            @Valid @RequestBody AttachEquipmentRequestDTO dto) {
        equipmentService.attachEquipmentUsage(
                dto.getInvoiceId(),
                dto.getEquipmentId(),
                dto.getMinutesUsed());
        return ResponseEntity.ok("تم ربط استخدام الجهاز بفاتورة الصرف بنجاح");
    }

    /**
     * ✅ معدّل: يرجع DTO بدل Entity
     */
    @GetMapping("/search")
    public ResponseEntity<Page<EquipmentResponseDTO>> searchEquipment(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String serialNumber,
            @RequestParam(required = false) EquipmentStatus status,
            @PageableDefault(size = 20) Pageable pageable) {
        Page<EquipmentResponseDTO> results = equipmentService.searchEquipment(
                name, type, serialNumber, status, pageable);
        return ResponseEntity.ok(results);
    }

    @GetMapping("/search-lite")
    public ResponseEntity<List<EquipmentResponseDTO>> searchLite(
            @RequestParam String query,
            @RequestParam(defaultValue = "20") Integer limit) {
        return ResponseEntity.ok(equipmentService.searchLite(query, limit));
    }
}