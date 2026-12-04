package com.general.surgerycenter.room.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.room.dto.RoomPriceSettingsRequestDTO;
import com.general.surgerycenter.room.entity.RoomPriceSettings;
import com.general.surgerycenter.room.service.RoomPriceSettingsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/room-prices")
@PreAuthorize("hasRole('ADMIN')")
public class RoomPriceSettingsController {

    @Autowired
    private RoomPriceSettingsService roomPriceSettingsService;

    @GetMapping
    public ResponseEntity<RoomPriceSettings> getRoomPrices() {
        return ResponseEntity.ok(roomPriceSettingsService.getSettings());
    }

    @PutMapping
    @Auditable(action = AuditAction.UPDATE, entityType = "RoomPriceSettings",
            description = "تعديل أسعار الغرف (سعر العملية + داخلي + VIP)")
    public ResponseEntity<RoomPriceSettings> updateRoomPrices(
            @RequestBody RoomPriceSettingsRequestDTO dto) {
        return ResponseEntity.ok(roomPriceSettingsService.updateSettings(
                dto.getOperationPrice(),
                dto.getInternalStandardPrice(),
                dto.getInternalVipPrice()));
    }
}