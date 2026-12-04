package com.general.surgerycenter.loans.service;

import com.general.surgerycenter.loans.dto.*;
import com.general.surgerycenter.loans.entity.LoanRepayment;
import com.general.surgerycenter.loans.entity.LoanStatus;
import com.general.surgerycenter.loans.entity.StaffLoan;
import com.general.surgerycenter.loans.exception.*;
import com.general.surgerycenter.loans.repository.LoanRepaymentRepository;
import com.general.surgerycenter.loans.repository.StaffLoanRepository;
import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.exception.StaffNotFoundException;
import com.general.surgerycenter.staff.repository.StaffRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class StaffLoanServiceImpl implements StaffLoanService {

    private final StaffLoanRepository loanRepository;
    private final LoanRepaymentRepository repaymentRepository;
    private final StaffRepository staffRepository;

    private static final BigDecimal ZERO = BigDecimal.ZERO;
    private static BigDecimal nz(BigDecimal v) { return v == null ? ZERO : v; }

    // ═══════════════════════════════════════════════════════════
    //  Loans
    // ═══════════════════════════════════════════════════════════

    @Override
    @Transactional
    public StaffLoanResponseDTO createLoan(StaffLoanRequestDTO dto) {

        if (dto.getLoanAmount() == null) {
            throw new IllegalArgumentException("مبلغ السلفة مطلوب");
        }

        Staff staff = staffRepository.findById(dto.getStaffId())
                .orElseThrow(() -> new StaffNotFoundException("الموظف غير موجود: " + dto.getStaffId()));

        if (Boolean.FALSE.equals(staff.getIsActive())) {
            throw new IllegalStateException("لا يمكن إضافة سلفة لموظف غير نشط");
        }

        if (dto.getLoanAmount().compareTo(ZERO) <= 0) {
            throw new IllegalArgumentException("مبلغ السلفة يجب أن يكون أكبر من صفر");
        }

        LocalDateTime loanDate = dto.getLoanDate() != null
                ? dto.getLoanDate().atStartOfDay()
                : LocalDateTime.now();

        StaffLoan loan = StaffLoan.builder()
                .staff(staff)
                .loanAmount(dto.getLoanAmount())
                .remainingAmount(dto.getLoanAmount())
                .loanDate(loanDate)
                .status(LoanStatus.Active)
                .notes(dto.getNotes() == null ? null : dto.getNotes().trim())
                .build();

        StaffLoan saved = loanRepository.save(loan);
        log.info("تم إضافة سلفة #{} للموظف #{} بمبلغ {} ج.م",
                saved.getLoanId(), staff.getStaffId(), saved.getLoanAmount());

        return mapToDTO(saved, false);
    }

    @Override
    @Transactional
    public StaffLoanResponseDTO updateLoan(Integer loanId, StaffLoanRequestDTO dto) {

        StaffLoan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new LoanNotFoundException(loanId));

        if (dto.getLoanAmount() != null) {
            if (dto.getLoanAmount().compareTo(ZERO) <= 0) {
                throw new IllegalArgumentException("مبلغ السلفة يجب أن يكون أكبر من صفر");
            }
            BigDecimal paid = nz(loan.getLoanAmount()).subtract(nz(loan.getRemainingAmount()));
            if (dto.getLoanAmount().compareTo(paid) < 0) {
                throw new InvalidRepaymentException(
                        "مبلغ السلفة الجديد (" + dto.getLoanAmount() + ") أقل من المسدد (" + paid + ")");
            }
            loan.setLoanAmount(dto.getLoanAmount());
            loan.setRemainingAmount(dto.getLoanAmount().subtract(paid));

            if (loan.getRemainingAmount().compareTo(ZERO) == 0) {
                loan.setStatus(LoanStatus.Completed);
            } else {
                loan.setStatus(LoanStatus.Active);
            }
        }

        if (dto.getLoanDate() != null) {
            loan.setLoanDate(dto.getLoanDate().atStartOfDay());
        }
        if (dto.getNotes() != null) {
            loan.setNotes(dto.getNotes().trim());
        }

        StaffLoan updated = loanRepository.save(loan);
        log.info("تم تحديث السلفة #{}", loanId);
        return mapToDTO(updated, false);
    }

    @Override
    @Transactional
    public void deleteLoan(Integer loanId) {
        StaffLoan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new LoanNotFoundException(loanId));

        BigDecimal remaining = nz(loan.getRemainingAmount());
        if (remaining.compareTo(ZERO) > 0) {
            throw new InvalidRepaymentException(
                    "لا يمكن حذف سلفة عليها مبلغ متبقي (" + remaining + " ج.م). " +
                            "سدد السلفة بالكامل أولاً، أو استخدم خيار الإلغاء (لو موجود).");
        }

        loanRepository.delete(loan);
        log.info("تم حذف السلفة #{} (مع كل السدادات)", loanId);
    }

    @Override
    @Transactional(readOnly = true)
    public StaffLoanResponseDTO getLoanById(Integer loanId) {
        StaffLoan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new LoanNotFoundException(loanId));
        return mapToDTO(loan, true);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<StaffLoanResponseDTO> listLoans(Integer staffId, LoanStatus status,
                                                LocalDate from, LocalDate to,
                                                Pageable pageable) {

        Specification<StaffLoan> spec = (root, query, cb) -> {
            if (query != null && Long.class != query.getResultType()) {
                root.fetch("staff", jakarta.persistence.criteria.JoinType.LEFT);
            }

            List<Predicate> predicates = new ArrayList<>();

            if (staffId != null) {
                predicates.add(cb.equal(root.get("staff").get("staffId"), staffId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(
                        root.get("loanDate"), from.atStartOfDay()));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(
                        root.get("loanDate"), to.atTime(23, 59, 59)));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return loanRepository.findAll(spec, pageable)
                .map(l -> mapToDTO(l, false));
    }

    @Override
    @Transactional(readOnly = true)
    public List<StaffLoanResponseDTO> listByStaff(Integer staffId) {
        return loanRepository.findByStaff_StaffIdOrderByLoanDateDesc(staffId)
                .stream().map(l -> mapToDTO(l, true)).toList();
    }

    // ═══════════════════════════════════════════════════════════
    //  Repayments
    // ═══════════════════════════════════════════════════════════

    @Override
    @Transactional
    public LoanRepaymentResponseDTO addRepayment(Integer loanId, LoanRepaymentRequestDTO dto) {

        StaffLoan loan = loanRepository.findByIdForUpdate(loanId)
                .orElseThrow(() -> new LoanNotFoundException(loanId));

        if (loan.getStatus() == LoanStatus.Completed) {
            throw new InvalidRepaymentException("السلفة مكتملة — لا يمكن إضافة سداد جديد");
        }

        if (dto.getRepaymentAmount() == null || dto.getRepaymentAmount().compareTo(ZERO) <= 0) {
            throw new InvalidRepaymentException("مبلغ السداد يجب أن يكون أكبر من صفر");
        }

        if (dto.getRepaymentAmount().compareTo(loan.getRemainingAmount()) > 0) {
            throw new InvalidRepaymentException(
                    "مبلغ السداد (" + dto.getRepaymentAmount() +
                            ") أكبر من المتبقي (" + loan.getRemainingAmount() + ")");
        }

        LoanRepayment repayment = LoanRepayment.builder()
                .loan(loan)
                .repaymentAmount(dto.getRepaymentAmount())
                .repaymentDate(dto.getRepaymentDate())
                .notes(dto.getNotes() == null ? null : dto.getNotes().trim())
                // ✅ paymentMethod هياخد Cash تلقائياً من @Builder.Default
                .build();

        LoanRepayment savedRepayment = repaymentRepository.save(repayment);

        BigDecimal newRemaining = loan.getRemainingAmount().subtract(dto.getRepaymentAmount());
        loan.setRemainingAmount(newRemaining);
        if (newRemaining.compareTo(ZERO) == 0) {
            loan.setStatus(LoanStatus.Completed);
        }
        loanRepository.save(loan);

        log.info("تم إضافة سداد {} ج.م للسلفة #{} — المتبقي: {}",
                dto.getRepaymentAmount(), loanId, newRemaining);

        return mapRepaymentToDTO(savedRepayment);
    }

    @Override
    @Transactional
    public void deleteRepayment(Integer repaymentId) {
        LoanRepayment repayment = repaymentRepository.findById(repaymentId)
                .orElseThrow(() -> new RepaymentNotFoundException(repaymentId));

        // ✅ FIX: pessimistic lock — يمنع race condition مع addRepayment
        //         قبل كده: addRepayment بياخد lock لكن deleteRepayment مش بياخد
        //         → لو اتنين شغالين في نفس اللحظة على نفس السلفة، ممكن المتبقي يتحسب غلط
        StaffLoan loan = loanRepository.findByIdForUpdate(
                repayment.getLoan().getLoanId()
        ).orElseThrow(() -> new LoanNotFoundException(repayment.getLoan().getLoanId()));

        BigDecimal newRemaining = loan.getRemainingAmount().add(repayment.getRepaymentAmount());
        loan.setRemainingAmount(newRemaining);
        if (newRemaining.compareTo(ZERO) > 0) {
            loan.setStatus(LoanStatus.Active);
        }
        loanRepository.save(loan);

        repaymentRepository.delete(repayment);
        log.info("تم حذف السداد #{} — المتبقي للسلفة #{} بقى {}",
                repaymentId, loan.getLoanId(), newRemaining);
    }

    @Override
    @Transactional(readOnly = true)
    public List<LoanRepaymentResponseDTO> listRepayments(Integer loanId) {
        return repaymentRepository.findByLoan_LoanIdOrderByRepaymentDateDesc(loanId)
                .stream().map(this::mapRepaymentToDTO).toList();
    }

    // ═══════════════════════════════════════════════════════════
    //  Summary
    // ═══════════════════════════════════════════════════════════

    @Override
    @Transactional(readOnly = true)
    public LoanSummaryDTO getSummary() {

        BigDecimal totalLoans = nz(loanRepository.sumAllLoans());
        BigDecimal totalRemaining = nz(loanRepository.sumAllRemaining());
        BigDecimal totalPaid = totalLoans.subtract(totalRemaining);

        long totalCount = loanRepository.count();
        long activeCount = loanRepository.countByStatus(LoanStatus.Active);
        long completedCount = loanRepository.countByStatus(LoanStatus.Completed);

        return LoanSummaryDTO.builder()
                .totalLoans(totalLoans)
                .totalPaid(totalPaid)
                .totalRemaining(totalRemaining)
                .totalCount(totalCount)
                .activeCount(activeCount)
                .completedCount(completedCount)
                .build();
    }

    // ═══════════════════════════════════════════════════════════
    //  Mappers
    // ═══════════════════════════════════════════════════════════

    private StaffLoanResponseDTO mapToDTO(StaffLoan l, boolean withRepayments) {

        BigDecimal paid = nz(l.getLoanAmount()).subtract(nz(l.getRemainingAmount()));

        Staff staff = l.getStaff();

        List<LoanRepaymentResponseDTO> repayments = null;
        if (withRepayments && l.getRepayments() != null) {
            repayments = l.getRepayments().stream()
                    .sorted((a, b) -> b.getRepaymentDate().compareTo(a.getRepaymentDate()))
                    .map(this::mapRepaymentToDTO)
                    .toList();
        }

        return StaffLoanResponseDTO.builder()
                .loanId(l.getLoanId())
                .staffId(staff != null ? staff.getStaffId() : null)
                .staffName(staff != null ? staff.getStaffFullName() : null)
                .staffType(staff != null && staff.getStaffType() != null
                        ? staff.getStaffType().name() : null)
                .staffTypeLabel(staff != null && staff.getStaffType() != null
                        ? staffTypeLabel(staff.getStaffType().name()) : null)
                .loanAmount(l.getLoanAmount())
                .paidAmount(paid)
                .remainingAmount(l.getRemainingAmount())
                .loanDate(l.getLoanDate())
                .status(l.getStatus())
                .statusLabel(statusLabel(l.getStatus()))
                .notes(l.getNotes())
                .repayments(repayments)
                .build();
    }

    private LoanRepaymentResponseDTO mapRepaymentToDTO(LoanRepayment r) {
        return LoanRepaymentResponseDTO.builder()
                .repaymentId(r.getRepaymentId())
                .loanId(r.getLoan() != null ? r.getLoan().getLoanId() : null)
                .repaymentAmount(r.getRepaymentAmount())
                .repaymentDate(r.getRepaymentDate())
                .paymentMethod(r.getPaymentMethod())   // ✅ من الدفعة 2
                .notes(r.getNotes())
                .build();
    }

    private String statusLabel(LoanStatus s) {
        if (s == null) return "—";
        return switch (s) {
            case Active -> "نشطة";
            case Completed -> "مكتملة";
        };
    }

    private String staffTypeLabel(String t) {
        if (t == null) return "—";
        return switch (t) {
            case "ADMIN" -> "إداري";
            case "ACCOUNTANT" -> "محاسب";
            case "RECEPTIONIST" -> "استقبال";
            case "STOREKEEPER" -> "أمين مخزن";
            case "OPERATIONS_NURSE" -> "ممرض عمليات";
            case "OPERATIONS_CLEANER" -> "عامل عمليات";
            case "WARD_NURSE" -> "ممرض داخلي";
            case "WARD_CLEANER" -> "عامل داخلي";
            default -> t;
        };
    }
}