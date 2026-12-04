package com.general.surgerycenter.item.scheduler;

import com.general.surgerycenter.item.service.item_batch_service.ItemBatchService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;

@Component
@RequiredArgsConstructor
@Slf4j
public class BatchExpiryScheduler {

    private final ItemBatchService itemBatchService;
    private final Clock clock;

    /**
     * تشغيل دوري يومي — 00:01 منتصف الليل.
     * cron = ثانية 0، دقيقة 1، ساعة 0
     */
    @Scheduled(cron = "0 1 0 * * ?")
    public void autoMarkExpiredBatches() {
        LocalDate today = LocalDate.now(clock);
        log.info("⏰ بدء التحديث التلقائي للدفعات المنتهية بتاريخ: {}", today);
        try {
            int count = itemBatchService.markExpiredBatches(today);
            log.info("✅ تم تحديث {} دفعة منتهية إلى EXPIRED", count);
        } catch (Exception e) {
            log.error("❌ خطأ في التحديث التلقائي: {}", e.getMessage(), e);
        }
    }

    /**
     * Catch-up عند بدء التطبيق — يكمل أي دفعات فاتت الـ cron.
     * العملية idempotent (بتبحث عن ACTIVE فقط) فمفيش مشكلة لو اتنفذت مرتين.
     */
    @EventListener(ApplicationReadyEvent.class)
    public void catchUpOnStartup() {
        log.info("🔁 Catch-up: فحص الدفعات المنتهية بعد بدء التطبيق");
        try {
            LocalDate today = LocalDate.now(clock);
            int count = itemBatchService.markExpiredBatches(today);
            log.info("✅ Catch-up اكتمل — تم تحديث {} دفعة", count);
        } catch (Exception e) {
            log.error("❌ فشل Catch-up: {}", e.getMessage(), e);
        }
    }
}