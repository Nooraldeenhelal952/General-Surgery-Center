package com.general.surgerycenter.loans.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.loans.dto.*;
import com.general.surgerycenter.loans.entity.LoanStatus;
import com.general.surgerycenter.loans.service.StaffLoanService;
import com.general.surgerycenter.staff.dto.StaffResponseDTO;
import com.general.surgerycenter.staff.service.StaffService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@Tag(name = "Accountant - Loans", description = "سلف الموظفين للمحاسب")
@RestController
@RequestMapping("/api/accountant/loans")
@PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT')")
@RequiredArgsConstructor
public class AccountantLoanController {

    private final StaffLoanService loanService;
    private final StaffService staffService;

    @Operation(summary = "قائمة السلف (Paginated)")
    @GetMapping
    public ResponseEntity<Page<StaffLoanResponseDTO>> list(
            @RequestParam(required = false) Integer staffId,
            @RequestParam(required = false) LoanStatus status,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "loanDate"));

        return ResponseEntity.ok(
                loanService.listLoans(staffId, status, from, to, pageable));
    }

    @Operation(summary = "ملخص السلف")
    @GetMapping("/summary")
    public ResponseEntity<LoanSummaryDTO> summary() {
        return ResponseEntity.ok(loanService.getSummary());
    }

    @Operation(summary = "جلب سلفة واحدة")
    @GetMapping("/{id}")
    public ResponseEntity<StaffLoanResponseDTO> getOne(@PathVariable Integer id) {
        return ResponseEntity.ok(loanService.getLoanById(id));
    }

    @Operation(summary = "سلف موظف معين")
    @GetMapping("/staff/{staffId}")
    public ResponseEntity<List<StaffLoanResponseDTO>> listByStaff(
            @PathVariable Integer staffId) {
        return ResponseEntity.ok(loanService.listByStaff(staffId));
    }

    @Operation(summary = "إضافة سلفة جديدة")
    @PostMapping
    @Auditable(action = AuditAction.CREATE, entityType = "StaffLoan",
            description = "إضافة سلفة جديدة")
    public ResponseEntity<StaffLoanResponseDTO> create(
            @Valid @RequestBody StaffLoanRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(loanService.createLoan(dto));
    }

    @Operation(summary = "تعديل سلفة")
    @PutMapping("/{id}")
    @Auditable(action = AuditAction.UPDATE, entityType = "StaffLoan",
            description = "تعديل سلفة", idParam = "id")
    public ResponseEntity<StaffLoanResponseDTO> update(
            @PathVariable Integer id,
            @Valid @RequestBody StaffLoanRequestDTO dto) {
        return ResponseEntity.ok(loanService.updateLoan(id, dto));
    }

    @Operation(summary = "حذف سلفة")
    @DeleteMapping("/{id}")
    @Auditable(action = AuditAction.DELETE, entityType = "StaffLoan",
            description = "حذف سلفة", idParam = "id")
    public ResponseEntity<Void> delete(@PathVariable Integer id) {
        loanService.deleteLoan(id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "إضافة سداد")
    @PostMapping("/{loanId}/repay")
    @Auditable(action = AuditAction.REPAY, entityType = "StaffLoan",
            description = "إضافة سداد لسلفة", idParam = "loanId")
    public ResponseEntity<LoanRepaymentResponseDTO> repay(
            @PathVariable Integer loanId,
            @Valid @RequestBody LoanRepaymentRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(loanService.addRepayment(loanId, dto));
    }

    @Operation(summary = "سجل السدادات")
    @GetMapping("/{loanId}/repayments")
    public ResponseEntity<List<LoanRepaymentResponseDTO>> repayments(
            @PathVariable Integer loanId) {
        return ResponseEntity.ok(loanService.listRepayments(loanId));
    }

    @Operation(summary = "حذف سداد")
    @DeleteMapping("/repayments/{repaymentId}")
    @Auditable(action = AuditAction.DELETE, entityType = "LoanRepayment",
            description = "حذف سداد", idParam = "repaymentId")
    public ResponseEntity<Void> deleteRepayment(@PathVariable Integer repaymentId) {
        loanService.deleteRepayment(repaymentId);
        return ResponseEntity.noContent().build();
    }

    /**
     * ⚠️ ملاحظة مهمة:
     * الحد الأقصى 1000 (كان 500). لو عدد الموظفين النشطين تجاوز 1000،
     * لازم نتحول لـ endpoint بحث مع pagination بدل ما نـ load الكل.
     *
     * حالياً: صفحة السلف بتستخدم ده لـ dropdown اختيار الموظف.
     * لو الشركة كبرت أكتر، الأفضل نضيف:
     *   GET /api/accountant/loans/staff-search?q=...
     * مع إرجاع أول 50 نتيجة.
     */
    @Operation(summary = "قائمة الموظفين النشطين (لـ dropdown السلف)")
    @GetMapping("/staff-list")
    public ResponseEntity<List<StaffResponseDTO>> staffList() {
        Page<StaffResponseDTO> page = staffService.searchStaff(
                null, null, null, null, null,
                null, null, null, null, true,
                null, null, null, null, null, null, null, null, null, null,
                PageRequest.of(0, 1000, Sort.by("staffFullName"))
        );
        return ResponseEntity.ok(page.getContent());
    }
}