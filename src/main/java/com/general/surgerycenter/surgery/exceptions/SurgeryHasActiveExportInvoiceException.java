package com.general.surgerycenter.surgery.exceptions;

public class SurgeryHasActiveExportInvoiceException extends RuntimeException {
    public SurgeryHasActiveExportInvoiceException(String message) {
        super(message);
    }
}
