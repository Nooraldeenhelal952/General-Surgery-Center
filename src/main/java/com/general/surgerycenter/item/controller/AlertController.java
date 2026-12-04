package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import com.general.surgerycenter.item.response_dto.ItemResponseDTO;
import com.general.surgerycenter.item.service.alert_service.AlertService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/alerts")
@RequiredArgsConstructor
public class AlertController {

    private final AlertService alertService;

    /**
     * ✅ إصلاح #18: يرجع DTO بدل Entity
     */
    @GetMapping("/expiry")
    public ResponseEntity<List<ItemBatchResponseDTO>> getExpiryAlerts(
            @RequestParam(defaultValue = "30") int leadTimeDays) {
        return ResponseEntity.ok(alertService.getExpiryAlerts(leadTimeDays));
    }

    /**
     * ✅ إصلاح #18: يرجع DTO بدل Entity
     */
    @GetMapping("/low-stock")
    public ResponseEntity<List<ItemResponseDTO>> getLowStockAlerts() {
        return ResponseEntity.ok(alertService.getLowStockAlerts());
    }
}