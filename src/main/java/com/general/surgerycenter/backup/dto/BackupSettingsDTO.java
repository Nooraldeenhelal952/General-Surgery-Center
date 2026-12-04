package com.general.surgerycenter.backup.dto;

import lombok.*;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BackupSettingsDTO {
    private String directory;
    private Integer maxKeep;
    private String mysqldumpPath;
    private String mysqlPath;
    private boolean directoryValid;
    private String directoryError;
}