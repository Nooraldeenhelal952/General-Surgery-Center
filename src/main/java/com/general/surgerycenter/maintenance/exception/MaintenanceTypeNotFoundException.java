package com.general.surgerycenter.maintenance.exception;

public class MaintenanceTypeNotFoundException extends RuntimeException {
    public MaintenanceTypeNotFoundException(Integer id) {
        super("نوع الصيانة غير موجود برقم: " + id);
    }
    public MaintenanceTypeNotFoundException(String message) {
        super(message);
    }
}