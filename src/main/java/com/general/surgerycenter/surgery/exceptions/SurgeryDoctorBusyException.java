package com.general.surgerycenter.surgery.exceptions;

public class SurgeryDoctorBusyException extends RuntimeException {
    public SurgeryDoctorBusyException(String message) {
        super(message);
    }
}
