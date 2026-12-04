package com.general.surgerycenter.patients.exception;

public class PatientInUseException extends RuntimeException {
    public PatientInUseException(String message) {
        super(message);
    }
}
