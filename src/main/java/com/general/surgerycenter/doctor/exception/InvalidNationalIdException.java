package com.general.surgerycenter.doctor.exception;

public class InvalidNationalIdException extends RuntimeException {

    public InvalidNationalIdException(String message) {
        super(message);
    }

    public InvalidNationalIdException(String message, Throwable cause) {
        super(message, cause);
    }
}