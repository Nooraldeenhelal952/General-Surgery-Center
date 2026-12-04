package com.general.surgerycenter.config;

import com.general.surgerycenter.doctor.repository.DoctorRepository;
import com.general.surgerycenter.room.repository.RoomRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * ✨ Self-heal on startup:
 * بيشتغل أول ما الـ app يقوم، وبيصلّح أي stale state في:
 *   - doctors.work_status = BUSY  (لكن مفيش عملية فعلية شغّالة)
 *   - rooms.room_status  = Occupied (لكن مفيش عملية فعلية شغّالة)
 *
 * الفايدة:
 *   - لو اترجع backup قديم فيه حالة وهمية → هتتصلح تلقائيًا.
 *   - لو أي transaction انهارت في نصها وسابت حالة معلّقة → هتتصلح.
 *   - صفر تدخل يدوي في MySQL.
 */
@Slf4j
@Component
public class StaleStateHealer {

    private final DoctorRepository doctorRepository;
    private final RoomRepository roomRepository;

    @Autowired
    public StaleStateHealer(DoctorRepository doctorRepository,
                            RoomRepository roomRepository) {
        this.doctorRepository = doctorRepository;
        this.roomRepository = roomRepository;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void healStaleStateOnStartup() {
        try {
            int healedDoctors = doctorRepository.healStaleBusyDoctors();
            int healedRooms = roomRepository.healStaleOccupiedRooms();

            if (healedDoctors > 0 || healedRooms > 0) {
                log.warn("🔧 Startup self-heal: {} doctors + {} rooms were stale — auto-fixed.",
                        healedDoctors, healedRooms);
            } else {
                log.info("✅ Startup self-heal: no stale state found.");
            }
        } catch (Exception e) {
            // ما نكسرش الـ startup لو الـ heal فشل — log + نكمل
            log.error("⚠️ Startup self-heal failed — check DB manually if issues persist.", e);
        }
    }
}