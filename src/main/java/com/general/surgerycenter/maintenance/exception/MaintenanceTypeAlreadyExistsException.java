package com.general.surgerycenter.maintenance.exception;

public class MaintenanceTypeAlreadyExistsException extends RuntimeException {
    public MaintenanceTypeAlreadyExistsException(String name) {
        super("نوع الصيانة موجود بالفعل: " + name);
    }
}