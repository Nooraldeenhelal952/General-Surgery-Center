package com.general.surgerycenter.patients.exception;

public class PatientDuplicateNationalIdException extends RuntimeException {
    public PatientDuplicateNationalIdException(String message) {
        super(message);
    }
}
