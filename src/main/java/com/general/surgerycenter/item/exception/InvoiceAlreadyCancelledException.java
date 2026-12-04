package com.general.surgerycenter.item.exception;

public class InvoiceAlreadyCancelledException extends RuntimeException {
    public InvoiceAlreadyCancelledException(String message) {
        super(message);
    }
}
