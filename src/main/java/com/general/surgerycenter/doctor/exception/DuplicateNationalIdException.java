package com.general.surgerycenter.doctor.exception;

public class DuplicateNationalIdException extends RuntimeException {

    public DuplicateNationalIdException(String message) {
        super(message);
    }

    public DuplicateNationalIdException(String message, Throwable cause) {
        super(message, cause);
    }
}