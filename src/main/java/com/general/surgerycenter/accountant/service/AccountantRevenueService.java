package com.general.surgerycenter.accountant.service;

import com.general.surgerycenter.accountant.dto.AccountantRevenueSummaryDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceResponseDTO;
import com.general.surgerycenter.surgery.dto.PatientInvoiceResponseDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;

public interface AccountantRevenueService {
    AccountantRevenueSummaryDTO getSummary(LocalDate from, LocalDate to);
    Page<ExportInvoiceResponseDTO> getWarehouseInvoices(LocalDate from, LocalDate to, Pageable pageable);
    Page<PatientInvoiceResponseDTO> getReceptionInvoices(LocalDate from, LocalDate to, Pageable pageable);
}