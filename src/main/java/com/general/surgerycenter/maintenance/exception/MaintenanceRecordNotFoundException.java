package com.general.surgerycenter.maintenance.exception;

public class MaintenanceRecordNotFoundException extends RuntimeException {

    // ✅ constructor رقم السجل (Integer)
    public MaintenanceRecordNotFoundException(Integer id) {
        super("سجل الصيانة غير موجود برقم: " + id);
    }

    // ✅ constructor رسالة نصية (String)
    public MaintenanceRecordNotFoundException(String message) {
        super(message);
    }
}