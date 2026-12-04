package com.general.surgerycenter.backup.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.general.surgerycenter.backup.dto.BackupSettingsDTO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.file.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class BackupSettingsService {

    private static final Path SETTINGS_FILE =
            Paths.get(System.getProperty("user.dir"), "backups", "backup-settings.json");

    private final ObjectMapper objectMapper;

    @Value("${backup.directory:backups}")
    private String defaultDirectory;

    @Value("${backup.max.keep:10}")
    private int defaultMaxKeep;

    @Value("${backup.mysqldump.path:mysqldump}")
    private String defaultMysqldump;

    @Value("${backup.mysql.path:mysql}")
    private String defaultMysql;

    // ═══════════════════════════════════════════════════════
    //  Read
    // ═══════════════════════════════════════════════════════
    public BackupSettingsDTO getSettings() {
        BackupSettingsDTO settings;
        try {
            if (Files.exists(SETTINGS_FILE)) {
                settings = objectMapper.readValue(
                        Files.readString(SETTINGS_FILE),
                        BackupSettingsDTO.class);
            } else {
                settings = defaultSettings();
            }
        } catch (Exception e) {
            log.warn("Failed to read backup settings, using defaults: {}", e.getMessage());
            settings = defaultSettings();
        }
        validateDirectory(settings);
        return settings;
    }

    // ═══════════════════════════════════════════════════════
    //  Update
    // ═══════════════════════════════════════════════════════
    public BackupSettingsDTO updateSettings(BackupSettingsDTO dto) {
        // Validate directory
        validateDirectory(dto);
        if (!dto.isDirectoryValid()) {
            throw new IllegalArgumentException(
                    "المسار غير صالح: " + dto.getDirectoryError());
        }

        // Sanitize
        if (dto.getMaxKeep() == null || dto.getMaxKeep() < 1) {
            dto.setMaxKeep(10);
        }
        if (dto.getMysqldumpPath() == null || dto.getMysqldumpPath().isBlank()) {
            dto.setMysqldumpPath(defaultMysqldump);
        }
        if (dto.getMysqlPath() == null || dto.getMysqlPath().isBlank()) {
            dto.setMysqlPath(defaultMysql);
        }

        // Save
        try {
            Files.createDirectories(SETTINGS_FILE.getParent());
            Files.writeString(SETTINGS_FILE,
                    objectMapper.writerWithDefaultPrettyPrinter()
                            .writeValueAsString(dto));
            log.info("Backup settings updated: dir={}, maxKeep={}",
                    dto.getDirectory(), dto.getMaxKeep());
        } catch (Exception e) {
            log.error("Failed to save backup settings", e);
            throw new RuntimeException("فشل حفظ الإعدادات: " + e.getMessage());
        }

        return dto;
    }

    // ═══════════════════════════════════════════════════════
    //  Helpers
    // ═══════════════════════════════════════════════════════
    private BackupSettingsDTO defaultSettings() {
        return BackupSettingsDTO.builder()
                .directory(defaultDirectory)
                .maxKeep(defaultMaxKeep)
                .mysqldumpPath(defaultMysqldump)
                .mysqlPath(defaultMysql)
                .build();
    }

    private void validateDirectory(BackupSettingsDTO dto) {
        if (dto.getDirectory() == null || dto.getDirectory().isBlank()) {
            dto.setDirectoryValid(false);
            dto.setDirectoryError("المسار فارغ");
            return;
        }

        try {
            Path path = Paths.get(dto.getDirectory());
            Files.createDirectories(path);

            // Test write
            Path testFile = path.resolve(".write-test-" + System.currentTimeMillis());
            Files.writeString(testFile, "test");
            Files.deleteIfExists(testFile);

            dto.setDirectoryValid(true);
            dto.setDirectoryError(null);
        } catch (Exception e) {
            dto.setDirectoryValid(false);
            dto.setDirectoryError("لا يمكن الكتابة في المسار: " + e.getMessage());
        }
    }
}