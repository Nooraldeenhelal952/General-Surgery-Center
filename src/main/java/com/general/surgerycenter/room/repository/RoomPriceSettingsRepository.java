package com.general.surgerycenter.room.repository;

import com.general.surgerycenter.room.entity.RoomPriceSettings;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;

@Repository
public interface RoomPriceSettingsRepository extends JpaRepository<RoomPriceSettings, Integer> {

    // ✅ جديد: ID ثابت = 1 (Thread-Safe)
    default RoomPriceSettings getOrCreate() {
        return findById(1).orElseGet(() -> save(
                RoomPriceSettings.builder()
                        .id(1)
                        .operationPrice(BigDecimal.ZERO)
                        .internalStandardPrice(BigDecimal.ZERO)
                        .internalVipPrice(BigDecimal.ZERO)
                        .build()
        ));
    }
}