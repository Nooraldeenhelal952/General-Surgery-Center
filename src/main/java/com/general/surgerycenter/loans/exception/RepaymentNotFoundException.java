package com.general.surgerycenter.loans.exception;

public class RepaymentNotFoundException extends RuntimeException {
    public RepaymentNotFoundException(Integer id) {
        super("سجل السداد غير موجود برقم: " + id);
    }
    public RepaymentNotFoundException(String message) {
        super(message);
    }
}