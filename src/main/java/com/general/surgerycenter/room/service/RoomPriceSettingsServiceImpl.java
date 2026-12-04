package com.general.surgerycenter.room.service;

import com.general.surgerycenter.room.entity.RoomPriceSettings;
import com.general.surgerycenter.room.repository.RoomPriceSettingsRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
public class RoomPriceSettingsServiceImpl implements RoomPriceSettingsService {

    private final RoomPriceSettingsRepository repository;

    public RoomPriceSettingsServiceImpl(RoomPriceSettingsRepository repository) {
        this.repository = repository;
    }

    // ✅ Caching: أول قراءة من DB، بعدها من الـ Cache
    @Override
    @Cacheable(value = "roomPriceSettings", key = "'current'")
    public RoomPriceSettings getSettings() {
        return repository.getOrCreate();
    }

    // ✅ إبطال الـ Cache عند التحديث
    @Override
    @Transactional
    @CacheEvict(value = "roomPriceSettings", allEntries = true)
    public RoomPriceSettings updateSettings(BigDecimal operationPrice,
                                            BigDecimal internalStandardPrice,
                                            BigDecimal internalVipPrice) {
        if (operationPrice != null && operationPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("سعر غرفة العمليات يجب أن يكون صفراً أو أكبر");
        }
        if (internalStandardPrice != null && internalStandardPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("سعر الغرفة الداخلية العادية يجب أن يكون صفراً أو أكبر");
        }
        if (internalVipPrice != null && internalVipPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("سعر الغرفة الداخلية VIP يجب أن يكون صفراً أو أكبر");
        }

        RoomPriceSettings settings = repository.getOrCreate();

        if (operationPrice != null) settings.setOperationPrice(operationPrice);
        if (internalStandardPrice != null) settings.setInternalStandardPrice(internalStandardPrice);
        if (internalVipPrice != null) settings.setInternalVipPrice(internalVipPrice);

        return repository.save(settings);
    }
}