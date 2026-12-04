package com.general.surgerycenter.surgery.exceptions;

public class SurgeryCancellationNotAllowedException extends RuntimeException {
    public SurgeryCancellationNotAllowedException(String message) {
        super(message);
    }
}