package com.general.surgerycenter.backup.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.backup.dto.BackupResultDTO;
import com.general.surgerycenter.backup.dto.BackupSettingsDTO;
import com.general.surgerycenter.backup.service.BackupService;
import com.general.surgerycenter.backup.service.BackupSettingsService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/backups")
// ✨ إصلاح #3: SUPER_ADMIN كمان
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
@RequiredArgsConstructor
public class BackupController {

    private final BackupService backupService;
    private final BackupSettingsService settingsService;

    // ═══════════════════════════════════════════════════════
    //  Create / List / Download / Delete
    // ═══════════════════════════════════════════════════════
    @PostMapping("/create")
    @Auditable(action = AuditAction.CREATE, entityType = "Backup",
            description = "إنشاء نسخة احتياطية من قاعدة البيانات")
    public ResponseEntity<BackupResultDTO> create() {
        BackupResultDTO result = backupService.createBackup();
        // ✨ إصلاح #4: HTTP 500 لو فشل
        if (!result.isSuccess()) {
            return ResponseEntity.internalServerError().body(result);
        }
        return ResponseEntity.ok(result);
    }

    @GetMapping("/list")
    public ResponseEntity<List<BackupResultDTO>> list() {
        return ResponseEntity.ok(backupService.listBackups());
    }

    @GetMapping("/download/{fileName}")
    public ResponseEntity<Resource> download(@PathVariable String fileName) {
        // ✨ إصلاح #8: تحقق من سلامة اسم الملف
        if (fileName == null || fileName.contains("..")
                || fileName.contains("/") || fileName.contains("\\")
                || fileName.contains("\"") || fileName.contains("\r") || fileName.contains("\n")) {
            return ResponseEntity.badRequest().build();
        }

        BackupSettingsDTO settings = settingsService.getSettings();
        Path filePath = Paths.get(settings.getDirectory()).toAbsolutePath()
                .resolve(fileName).normalize();

        Resource resource = new FileSystemResource(filePath);
        if (!resource.exists() || !Files.isReadable(filePath)) {
            return ResponseEntity.notFound().build();
        }

        // ✨ إصلاح #8: ContentDisposition API الآمن
        ContentDisposition cd = ContentDisposition.attachment()
                .filename(fileName, StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, cd.toString())
                .body(resource);
    }

    @DeleteMapping("/{fileName}")
    @Auditable(action = AuditAction.DELETE, entityType = "Backup",
            description = "حذف نسخة احتياطية")
    public ResponseEntity<Map<String, Object>> delete(@PathVariable String fileName) {
        boolean deleted = backupService.deleteBackup(fileName);
        if (deleted) {
            return ResponseEntity.ok(Map.of(
                    "status", 200,
                    "message", "تم حذف النسخة",
                    "fileName", fileName
            ));
        }
        return ResponseEntity.badRequest().body(Map.of(
                "message", "فشل الحذف — الملف غير موجود أو اسم غير صالح"
        ));
    }

    // ═══════════════════════════════════════════════════════
    //  Restore
    // ═══════════════════════════════════════════════════════
    @PostMapping("/restore/{fileName}")
    @Auditable(action = AuditAction.RESTORE, entityType = "Backup",
            description = "استعادة قاعدة البيانات من نسخة احتياطية")
    public ResponseEntity<BackupResultDTO> restore(
            @PathVariable String fileName,
            @RequestParam(defaultValue = "false") Boolean confirmRestore) {

        if (!Boolean.TRUE.equals(confirmRestore)) {
            return ResponseEntity.badRequest().body(
                    BackupResultDTO.builder()
                            .success(false)
                            .message("يجب تأكيد الاستعادة بـ confirmRestore=true")
                            .build()
            );
        }

        BackupResultDTO result = backupService.restore(fileName);
        // ✨ إصلاح #4: HTTP 500 لو فشل
        if (!result.isSuccess()) {
            return ResponseEntity.internalServerError().body(result);
        }
        return ResponseEntity.ok(result);
    }

    // ═══════════════════════════════════════════════════════
    //  Settings
    // ═══════════════════════════════════════════════════════
    @GetMapping("/settings")
    public ResponseEntity<BackupSettingsDTO> getSettings() {
        return ResponseEntity.ok(settingsService.getSettings());
    }

    @PutMapping("/settings")
    @Auditable(action = AuditAction.UPDATE, entityType = "BackupSettings",
            description = "تعديل إعدادات النسخ الاحتياطي")
    public ResponseEntity<BackupSettingsDTO> updateSettings(
            @RequestBody BackupSettingsDTO dto) {
        return ResponseEntity.ok(settingsService.updateSettings(dto));
    }
}