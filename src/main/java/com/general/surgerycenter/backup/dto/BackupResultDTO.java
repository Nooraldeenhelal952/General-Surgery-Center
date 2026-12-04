package com.general.surgerycenter.backup.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class BackupResultDTO {
    private String fileName;
    private long fileSizeBytes;
    private String fileSizeHuman;
    private LocalDateTime createdAt;
    private boolean success;
    private String message;
    private long durationMs;
}