package com.general.surgerycenter.audit.entity;

public enum AuditAction {
    CREATE, UPDATE, DELETE,
    SOFT_DELETE, HARD_DELETE,
    RESTORE, CANCEL, REVERSE,
    LOGIN, LOGOUT,
    WRITE_OFF, REPAY
}