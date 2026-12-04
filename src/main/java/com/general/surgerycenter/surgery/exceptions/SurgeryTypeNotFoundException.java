package com.general.surgerycenter.surgery.exceptions;

public class SurgeryTypeNotFoundException extends RuntimeException {
    public SurgeryTypeNotFoundException(String message) {
        super(message);
    }
}