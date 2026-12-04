package com.general.surgerycenter.audit.service;

import com.general.surgerycenter.audit.entity.AuditLog;
import com.general.surgerycenter.audit.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository repo;

    @Async("auditExecutor")
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void log(AuditLog entry) {
        try {
            repo.save(entry);
        } catch (Exception e) {
            // Fail-safe: لو حفظ الـ audit وقع، ما نكسرش البيزنس
            log.error("Failed to persist audit log: {}", e.getMessage(), e);
        }
    }
}