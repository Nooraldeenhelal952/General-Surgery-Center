package com.general.surgerycenter.item.exception;

public class InvoiceHasActiveDeductionsException extends RuntimeException {
    public InvoiceHasActiveDeductionsException(String message) {
        super(message);
    }
}
