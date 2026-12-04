package com.general.surgerycenter.doctor.exception;

public class DoctorInUseException extends RuntimeException {
    public DoctorInUseException(String message) {
        super(message);
    }
}