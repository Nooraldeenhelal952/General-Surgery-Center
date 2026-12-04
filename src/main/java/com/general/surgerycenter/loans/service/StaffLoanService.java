package com.general.surgerycenter.loans.service;

import com.general.surgerycenter.loans.dto.*;
import com.general.surgerycenter.loans.entity.LoanStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface StaffLoanService {

    // Loans
    StaffLoanResponseDTO createLoan(StaffLoanRequestDTO dto);

    StaffLoanResponseDTO updateLoan(Integer loanId, StaffLoanRequestDTO dto);

    void deleteLoan(Integer loanId);

    StaffLoanResponseDTO getLoanById(Integer loanId);

    Page<StaffLoanResponseDTO> listLoans(Integer staffId, LoanStatus status,
                                         LocalDate from, LocalDate to,
                                         Pageable pageable);

    List<StaffLoanResponseDTO> listByStaff(Integer staffId);

    // Repayments
    LoanRepaymentResponseDTO addRepayment(Integer loanId, LoanRepaymentRequestDTO dto);

    void deleteRepayment(Integer repaymentId);

    List<LoanRepaymentResponseDTO> listRepayments(Integer loanId);

    // Summary
    LoanSummaryDTO getSummary();
}