package com.general.surgerycenter.room.service;

import com.general.surgerycenter.room.entity.RoomPriceSettings;

import java.math.BigDecimal;

public interface RoomPriceSettingsService {

    RoomPriceSettings getSettings();

    RoomPriceSettings updateSettings(BigDecimal operationPrice,
                                     BigDecimal internalStandardPrice,
                                     BigDecimal internalVipPrice);
}