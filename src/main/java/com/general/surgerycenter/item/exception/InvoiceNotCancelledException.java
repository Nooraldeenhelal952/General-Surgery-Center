package com.general.surgerycenter.item.exception;

public class InvoiceNotCancelledException extends RuntimeException {
    public InvoiceNotCancelledException(String message) {
        super(message);
    }
}