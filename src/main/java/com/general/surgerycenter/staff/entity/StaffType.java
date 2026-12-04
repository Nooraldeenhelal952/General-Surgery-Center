package com.general.surgerycenter.staff.entity;

public enum StaffType {
    ADMIN,
    ACCOUNTANT,
    RECEPTIONIST,
    STOREKEEPER,
    OPERATIONS_CLEANER,
    WARD_CLEANER,
    OPERATIONS_NURSE,
    WARD_NURSE,
    ANESTHESIA_TECH;

    public boolean isMedical() {
        return switch (this) {
            case ADMIN, ACCOUNTANT, RECEPTIONIST, STOREKEEPER -> false;
            case OPERATIONS_CLEANER, WARD_CLEANER,
                 OPERATIONS_NURSE, WARD_NURSE, ANESTHESIA_TECH -> true;
        };
    }
}