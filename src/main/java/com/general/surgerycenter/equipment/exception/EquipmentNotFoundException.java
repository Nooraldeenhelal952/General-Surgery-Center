package com.general.surgerycenter.equipment.exception;

public class EquipmentNotFoundException extends RuntimeException {
    public EquipmentNotFoundException(Integer equipmentId) {
        super("الجهاز غير موجود: " + equipmentId);
    }

    public EquipmentNotFoundException(String message) {
        super(message);
    }
}