package com.general.surgerycenter.loans.exception;

public class LoanNotFoundException extends RuntimeException {
    public LoanNotFoundException(Integer id) {
        super("السلفة غير موجودة برقم: " + id);
    }
    public LoanNotFoundException(String message) {
        super(message);
    }
}