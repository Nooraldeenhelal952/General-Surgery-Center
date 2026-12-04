package com.general.surgerycenter.patients.exception;

public class PatientDuplicatePhoneException extends RuntimeException {
    public PatientDuplicatePhoneException(String message) {
        super(message);
    }
}
