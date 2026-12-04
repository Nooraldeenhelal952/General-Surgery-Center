package com.general.surgerycenter.item.exception;

public class PriceBelowMinSaleException extends RuntimeException {
    public PriceBelowMinSaleException(String message) {
        super(message);
    }
}
