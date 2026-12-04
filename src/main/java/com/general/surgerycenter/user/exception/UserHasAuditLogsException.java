package com.general.surgerycenter.user.exception;

public class UserHasAuditLogsException extends RuntimeException {
    public UserHasAuditLogsException(String message) {
        super(message);
    }
}