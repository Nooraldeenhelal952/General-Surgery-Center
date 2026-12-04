package com.general.surgerycenter.item.exception;

public class InsufficientBatchQuantityException extends RuntimeException {
    public InsufficientBatchQuantityException(String message) {
        super(message);
    }
}