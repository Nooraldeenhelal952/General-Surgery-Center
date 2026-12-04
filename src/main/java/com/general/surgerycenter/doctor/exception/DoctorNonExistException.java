package com.general.surgerycenter.doctor.exception;

public class DoctorNonExistException extends RuntimeException {
    public DoctorNonExistException(String message) {
        super(message);
    }
}
