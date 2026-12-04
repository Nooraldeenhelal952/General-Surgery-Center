package com.general.surgerycenter.doctor.exception;

public class SpecializationInUseException extends RuntimeException {
    public SpecializationInUseException(String message) {
        super(message);
    }
}