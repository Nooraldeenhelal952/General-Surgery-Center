package com.general.surgerycenter.surgery.exceptions;

public class SurgeryAlreadyCompletedException extends RuntimeException {
    public SurgeryAlreadyCompletedException(String message) {
        super(message);
    }
}
