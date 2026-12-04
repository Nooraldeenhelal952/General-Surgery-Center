package com.general.surgerycenter.equipment.exception;

public class EquipmentDuplicateSerialException extends RuntimeException {
    public EquipmentDuplicateSerialException(String serial) {
        super("رقم تسلسلي مكرر: " + serial);
    }
}