package com.general.surgerycenter.room.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomPriceSettingsRequestDTO {
    private BigDecimal operationPrice;
    private BigDecimal internalStandardPrice;
    private BigDecimal internalVipPrice;
}