package com.general.surgerycenter.surgery.service;

import com.general.surgerycenter.surgery.dto.PatientInvoiceResponseDTO;

import java.util.List;

public interface PatientInvoiceService {

    PatientInvoiceResponseDTO createInvoiceForSurgery(Integer surgeryId);

    PatientInvoiceResponseDTO getInvoiceBySurgeryId(Integer surgeryId);

    /**
     * Soft delete: يحط deleted = true.
     */
    void softDeleteInvoice(Integer invoiceId);

    /**
     * Hard delete: شرط تكون soft-deleted الأول.
     */
    void permanentDeleteInvoice(Integer invoiceId);

    /**
     * كل فواتير عملية معينة (بما فيها الملغاة) — للتاريخ
     */
    List<PatientInvoiceResponseDTO> getAllInvoicesForSurgery(Integer surgeryId);
}