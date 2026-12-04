package com.general.surgerycenter.accountant.service;

import com.general.surgerycenter.accountant.dto.AccountantExpenseSummaryDTO;
import com.general.surgerycenter.accountant.dto.ExpiredBatchRowDTO;
import com.general.surgerycenter.accountant.dto.SalaryExpenseRowDTO;
import com.general.surgerycenter.accountant.dto.WriteOffExpenseRowDTO;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceResponseDTO;
import com.general.surgerycenter.loans.dto.StaffLoanResponseDTO;
import com.general.surgerycenter.maintenance.dto.MaintenanceResponseDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface AccountantExpenseService {

    AccountantExpenseSummaryDTO getSummary(LocalDate from, LocalDate to);

    Page<SalaryExpenseRowDTO> getSalaries(LocalDate from, LocalDate to, Pageable pageable);

    Page<PurchaseInvoiceResponseDTO> getPurchases(LocalDate from, LocalDate to, Pageable pageable);

    Page<StaffLoanResponseDTO> getLoans(LocalDate from, LocalDate to, Pageable pageable);

    Page<MaintenanceResponseDTO> getMaintenance(LocalDate from, LocalDate to, Pageable pageable);

    /* ═══════════ ✨ الهالك ═══════════ */

    Page<WriteOffExpenseRowDTO> getWriteOffs(LocalDate from, LocalDate to, Pageable pageable);

    List<ExpiredBatchRowDTO> getCurrentExpiredBatches();

    BigDecimal getCurrentExpiredStockValue();
}