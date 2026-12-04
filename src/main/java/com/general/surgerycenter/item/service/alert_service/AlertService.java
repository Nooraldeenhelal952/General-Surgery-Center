package com.general.surgerycenter.item.service.alert_service;

import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import com.general.surgerycenter.item.response_dto.ItemResponseDTO;

import java.util.List;

public interface AlertService {

    /**
     * Batches expiring within a configurable lead time.
     * ✅ إصلاح #18: يرجع DTO بدل Entity
     */
    List<ItemBatchResponseDTO> getExpiryAlerts(int leadTimeDays);

    /**
     * Items whose total available quantity has fallen at or below reorder level.
     * ✅ إصلاح #18: يرجع DTO بدل Entity
     */
    List<ItemResponseDTO> getLowStockAlerts();
}