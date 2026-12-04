package com.general.surgerycenter.backup.service;

import com.general.surgerycenter.backup.dto.BackupResultDTO;
import com.general.surgerycenter.backup.dto.BackupSettingsDTO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.nio.file.attribute.PosixFilePermissions;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
public class BackupService {

    private final BackupSettingsService settingsService;

    @Value("${spring.datasource.url}")
    private String dbUrl;

    @Value("${spring.datasource.username}")
    private String dbUser;

    @Value("${spring.datasource.password}")
    private String dbPassword;

    private static final DateTimeFormatter FILE_FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss");

    private static final long DUMP_TIMEOUT_MIN = 10;
    private static final long RESTORE_TIMEOUT_MIN = 15;

    // ═══════════════════════════════════════════════════════
    //  Create Backup
    // ═══════════════════════════════════════════════════════
    public BackupResultDTO createBackup() {
        long start = System.currentTimeMillis();
        BackupSettingsDTO settings = settingsService.getSettings();

        String fileName = "backup_" + LocalDateTime.now().format(FILE_FMT) + ".sql";
        Path backupPath = Paths.get(settings.getDirectory()).toAbsolutePath()
                .resolve(fileName);

        // ✨ إصلاح #5: تحقق من الباسورد
        if (dbPassword == null || dbPassword.isEmpty()) {
            return fail("كلمة مرور الداتابيز فارغة — تحقق من application.properties", start);
        }

        Path cnfFile = null;
        try {
            Files.createDirectories(backupPath.getParent());
            String dbName = extractDbName(dbUrl);
            log.info("Starting backup for db: {} → {}", dbName, backupPath);

            // ✨ إصلاح #1: استخدام --defaults-extra-file بدل -p
            cnfFile = createTempCnfFile();

            ProcessBuilder pb = new ProcessBuilder(
                    settings.getMysqldumpPath(),
                    "--defaults-extra-file=" + cnfFile.toAbsolutePath(),
                    "--single-transaction",
                    "--routines",
                    "--triggers",
                    "--events",
                    "--add-drop-table",
                    "--complete-insert",
                    "--default-character-set=utf8mb4",
                    "--set-gtid-purged=OFF",
                    "--column-statistics=0",
                    dbName
            );

            pb.redirectOutput(backupPath.toFile());
            pb.redirectErrorStream(false);

            Process process = pb.start();

            // ✨ إصلاح #2 + #6: stderr على thread + timeout
            StringBuilder stderrBuf = new StringBuilder();
            Thread stderrThread = new Thread(() -> {
                try (BufferedReader reader = new BufferedReader(
                        new InputStreamReader(process.getErrorStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) {
                        stderrBuf.append(line).append('\n');
                    }
                } catch (IOException ignored) { }
            }, "mysqldump-stderr");
            stderrThread.setDaemon(true);
            stderrThread.start();

            if (!process.waitFor(DUMP_TIMEOUT_MIN, TimeUnit.MINUTES)) {
                process.destroyForcibly();
                stderrThread.join(3000);
                Files.deleteIfExists(backupPath);
                return fail("انتهت المهلة (" + DUMP_TIMEOUT_MIN + " دقائق) — تم إلغاء العملية", start);
            }

            try { stderrThread.join(5000); } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }

            int exitCode = process.exitValue();
            String stderr = stderrBuf.toString().trim();

            if (exitCode != 0) {
                Files.deleteIfExists(backupPath);
                return fail("mysqldump exit code: " + exitCode
                        + (stderr.isBlank() ? "" : " — " + stderr), start);
            }

            long size = Files.size(backupPath);
            cleanupOldBackups(settings);

            log.info("Backup done: {} ({} bytes) in {}ms",
                    fileName, size, System.currentTimeMillis() - start);

            return BackupResultDTO.builder()
                    .fileName(fileName)
                    .fileSizeBytes(size)
                    .fileSizeHuman(humanSize(size))
                    .createdAt(LocalDateTime.now())
                    .success(true)
                    .message("تم إنشاء النسخة الاحتياطية بنجاح")
                    .durationMs(System.currentTimeMillis() - start)
                    .build();

        } catch (Exception e) {
            log.error("Backup failed", e);
            try { Files.deleteIfExists(backupPath); } catch (IOException ignored) { }
            return fail("فشل: " + e.getMessage(), start);
        } finally {
            // ✨ امسح ملف الباسورد المؤقت دايماً
            if (cnfFile != null) {
                try { Files.deleteIfExists(cnfFile); } catch (IOException ignored) { }
            }
        }
    }

    // ═══════════════════════════════════════════════════════
    //  Restore
    // ═══════════════════════════════════════════════════════
    public BackupResultDTO restore(String fileName) {
        long start = System.currentTimeMillis();
        BackupSettingsDTO settings = settingsService.getSettings();

        if (fileName == null || fileName.contains("..")
                || fileName.contains("/") || fileName.contains("\\")) {
            return fail("اسم ملف غير صالح", start);
        }

        // ✨ إصلاح #5: تحقق من الباسورد
        if (dbPassword == null || dbPassword.isEmpty()) {
            return fail("كلمة مرور الداتابيز فارغة", start);
        }

        Path backupPath = Paths.get(settings.getDirectory()).toAbsolutePath()
                .resolve(fileName);
        if (!Files.exists(backupPath)) {
            return fail("الملف غير موجود: " + fileName, start);
        }

        // نسخة أمان قبل الاستعادة
        log.warn("Creating pre-restore safety backup...");
        BackupResultDTO preBackup = createBackup();
        if (!preBackup.isSuccess()) {
            return fail("فشل إنشاء نسخة الأمان قبل الاستعادة — تم إلغاء العملية", start);
        }
        log.warn("Safety backup created: {}", preBackup.getFileName());

        Path cnfFile = null;
        try {
            String dbName = extractDbName(dbUrl);
            log.warn("Starting restore: {} → database {}", fileName, dbName);

            // ✨ إصلاح #1: --defaults-extra-file
            cnfFile = createTempCnfFile();

            ProcessBuilder pb = new ProcessBuilder(
                    settings.getMysqlPath(),
                    "--defaults-extra-file=" + cnfFile.toAbsolutePath(),
                    "--default-character-set=utf8mb4",
                    dbName
            );

            pb.redirectErrorStream(false);
            Process process = pb.start();

            // ✨ إصلاح #2: stderr على thread منفصل لمنع deadlock
            StringBuilder stderrBuf = new StringBuilder();
            Thread stderrThread = new Thread(() -> {
                try (BufferedReader reader = new BufferedReader(
                        new InputStreamReader(process.getErrorStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) {
                        stderrBuf.append(line).append('\n');
                    }
                } catch (IOException ignored) { }
            }, "mysql-restore-stderr");
            stderrThread.setDaemon(true);
            stderrThread.start();

            // اكتب stdin
            long[] skippedLines = {0};
            try (OutputStream stdin = process.getOutputStream();
                 BufferedReader reader = Files.newBufferedReader(
                         backupPath, StandardCharsets.UTF_8)) {

                String line;
                while ((line = reader.readLine()) != null) {
                    if (shouldSkipLine(line)) {
                        skippedLines[0]++;
                        log.debug("Skipped: {}", line.substring(0,
                                Math.min(120, line.length())));
                        continue;
                    }
                    stdin.write(line.getBytes(StandardCharsets.UTF_8));
                    stdin.write('\n');
                }
                stdin.flush();
            } catch (IOException ioe) {
                log.warn("Error while streaming to mysql: {}", ioe.getMessage());
            }

            // ✨ إصلاح #6: timeout
            if (!process.waitFor(RESTORE_TIMEOUT_MIN, TimeUnit.MINUTES)) {
                process.destroyForcibly();
                stderrThread.join(3000);
                return fail("انتهت مهلة الاستعادة (" + RESTORE_TIMEOUT_MIN + " دقائق) "
                        + "| نسخة الأمان: " + preBackup.getFileName(), start);
            }

            try { stderrThread.join(5000); } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }

            int exitCode = process.exitValue();
            String relevantStderr = filterStderr(stderrBuf.toString());

            if (exitCode != 0) {
                log.error("Restore failed. exitCode={}, stderr={}", exitCode, relevantStderr);
                return fail("mysql exit code: " + exitCode
                        + (relevantStderr.isBlank() ? "" : " — " + relevantStderr)
                        + " | نسخة الأمان: " + preBackup.getFileName(), start);
            }

            log.warn("Restore completed. Skipped {} GTID lines. Safety backup: {}",
                    skippedLines[0], preBackup.getFileName());

            String msg = "✅ تم الاستعادة بنجاح — يجب إعادة تشغيل التطبيق الآن"
                    + " | تم تخطي " + skippedLines[0] + " سطر GTID"
                    + " | نسخة الأمان: " + preBackup.getFileName();

            return BackupResultDTO.builder()
                    .fileName(fileName)
                    .success(true)
                    .message(msg)
                    .durationMs(System.currentTimeMillis() - start)
                    .build();

        } catch (Exception e) {
            log.error("Restore failed", e);
            return fail("فشل الاستعادة: " + e.getMessage()
                    + " | نسخة الأمان: " + preBackup.getFileName(), start);
        } finally {
            // ✨ امسح ملف الباسورد المؤقت
            if (cnfFile != null) {
                try { Files.deleteIfExists(cnfFile); } catch (IOException ignored) { }
            }
        }
    }

    /**
     * ✨ إنشاء ملف .cnf مؤقت لتجنب ظهور الباسورد في process list
     */
    private Path createTempCnfFile() throws IOException {
        Path cnf = Files.createTempFile("mysql-backup-", ".cnf");
        try {
            Files.setPosixFilePermissions(cnf, PosixFilePermissions.fromString("rw-------"));
        } catch (UnsupportedOperationException ignored) {
            // Windows — permissions handled by OS
        }
        String content = "[client]\n"
                + "user=" + dbUser + "\n"
                + "password=" + dbPassword + "\n";
        Files.writeString(cnf, content, StandardCharsets.UTF_8);
        return cnf;
    }

    private boolean shouldSkipLine(String line) {
        if (line == null) return false;
        String trimmed = line.trim();
        if (trimmed.startsWith("SET @@GLOBAL.GTID_PURGED")) return true;
        if (trimmed.contains("@@GLOBAL.GTID_PURGED")) return true;
        return false;
    }

    private String filterStderr(String stderr) {
        if (stderr == null || stderr.isBlank()) return "";
        StringBuilder sb = new StringBuilder();
        for (String line : stderr.split("\n")) {
            String t = line.trim();
            if (t.isEmpty()) continue;
            if (t.contains("Using a password on the command line interface can be insecure")) {
                continue;
            }
            sb.append(t).append("\n");
        }
        return sb.toString().trim();
    }

    // ═══════════════════════════════════════════════════════
    //  List / Delete
    // ═══════════════════════════════════════════════════════
    public List<BackupResultDTO> listBackups() {
        try {
            BackupSettingsDTO settings = settingsService.getSettings();
            Path dir = Paths.get(settings.getDirectory()).toAbsolutePath();
            if (!Files.exists(dir)) return List.of();

            try (Stream<Path> stream = Files.list(dir)) {
                return stream
                        .filter(p -> p.toString().endsWith(".sql"))
                        .sorted(Comparator.comparing(
                                (Path p) -> p.getFileName().toString()).reversed())
                        .map(this::mapToDTO)
                        .toList();
            }
        } catch (IOException e) {
            log.error("List backups failed", e);
            return List.of();
        }
    }

    public boolean deleteBackup(String fileName) {
        if (fileName == null || fileName.contains("..")
                || fileName.contains("/") || fileName.contains("\\")) {
            return false;
        }
        try {
            BackupSettingsDTO settings = settingsService.getSettings();
            // ✨ إصلاح #9: toAbsolutePath() للاتساق
            Path filePath = Paths.get(settings.getDirectory()).toAbsolutePath()
                    .resolve(fileName);
            return Files.deleteIfExists(filePath);
        } catch (IOException e) {
            log.error("Delete backup failed", e);
            return false;
        }
    }

    // ═══════════════════════════════════════════════════════
    //  Helpers
    // ═══════════════════════════════════════════════════════
    private BackupResultDTO fail(String msg, long start) {
        return BackupResultDTO.builder()
                .success(false)
                .message(msg)
                .durationMs(System.currentTimeMillis() - start)
                .build();
    }

    private BackupResultDTO mapToDTO(Path p) {
        try {
            long size = Files.size(p);
            LocalDateTime createdAt = LocalDateTime.ofInstant(
                    Files.getLastModifiedTime(p).toInstant(),
                    java.time.ZoneId.systemDefault());
            return BackupResultDTO.builder()
                    .fileName(p.getFileName().toString())
                    .fileSizeBytes(size)
                    .fileSizeHuman(humanSize(size))
                    .createdAt(createdAt)
                    .success(true)
                    .build();
        } catch (IOException e) {
            return BackupResultDTO.builder()
                    .fileName(p.getFileName().toString())
                    .success(false)
                    .build();
        }
    }

    private void cleanupOldBackups(BackupSettingsDTO settings) {
        try {
            int maxKeep = settings.getMaxKeep() != null ? settings.getMaxKeep() : 10;
            Path dir = Paths.get(settings.getDirectory());
            List<Path> backups;
            try (Stream<Path> s = Files.list(dir)) {
                backups = s.filter(p -> p.toString().endsWith(".sql"))
                        .sorted(Comparator.comparing(
                                (Path p) -> p.getFileName().toString()).reversed())
                        .toList();
            }
            for (int i = maxKeep; i < backups.size(); i++) {
                Files.deleteIfExists(backups.get(i));
                log.info("Deleted old backup: {}", backups.get(i).getFileName());
            }
        } catch (IOException e) {
            log.warn("Cleanup old backups failed", e);
        }
    }

    private String extractDbName(String url) {
        Matcher m = Pattern.compile("//[^/]+/([^?;]+)").matcher(url);
        if (m.find()) return m.group(1);
        throw new IllegalArgumentException("Cannot extract db name from: " + url);
    }

    public String humanSize(long bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return String.format("%.1f KB", bytes / 1024.0);
        if (bytes < 1024L * 1024 * 1024) return String.format("%.2f MB", bytes / (1024.0 * 1024));
        return String.format("%.2f GB", bytes / (1024.0 * 1024 * 1024));
    }
}