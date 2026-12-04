package com.general.surgerycenter.equipment.exception;

public class EquipmentDuplicateNameException extends RuntimeException {
    public EquipmentDuplicateNameException(String name) {
        super("جهاز بنفس الاسم موجود بالفعل: " + name);
    }
}