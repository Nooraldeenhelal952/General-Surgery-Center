package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.item.request_dto.CustomerRequestDTO;
import com.general.surgerycenter.item.response_dto.CustomerResponseDTO;
import com.general.surgerycenter.item.service.customer_service.CustomerService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Slf4j
@RestController
@RequestMapping("/api/customers")
@RequiredArgsConstructor
public class CustomerController {

    private final CustomerService customerService;

    // ========== قراءة ==========

    @GetMapping
    public ResponseEntity<List<CustomerResponseDTO>> getAll(
            @RequestParam(required = false) String q) {
        if (q != null && !q.trim().isEmpty()) {
            return ResponseEntity.ok(customerService.searchByName(q));
        }
        return ResponseEntity.ok(customerService.getAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<CustomerResponseDTO> getById(@PathVariable Integer id) {
        return ResponseEntity.ok(customerService.getById(id));
    }

    @GetMapping("/paged")
    public ResponseEntity<Page<CustomerResponseDTO>> getAllPaged(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) String nationalId,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(customerService.searchPaged(name, phone, nationalId, pageable));
    }

    @GetMapping("/search-lite")
    public ResponseEntity<List<CustomerResponseDTO>> searchLite(
            @RequestParam String query,
            @RequestParam(defaultValue = "20") Integer limit) {
        return ResponseEntity.ok(customerService.searchLite(query, limit));
    }

    // ========== كتابة ==========

    @PostMapping
    @Auditable(action = AuditAction.CREATE, entityType = "Customer",
            description = "إضافة عميل جديد")
    public ResponseEntity<CustomerResponseDTO> create(
            @Valid @RequestBody CustomerRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(customerService.create(dto));
    }

    @PutMapping("/{id}")
    @Auditable(action = AuditAction.UPDATE, entityType = "Customer",
            description = "تعديل عميل", idParam = "id")
    public ResponseEntity<CustomerResponseDTO> update(
            @PathVariable Integer id,
            @Valid @RequestBody CustomerRequestDTO dto) {
        return ResponseEntity.ok(customerService.update(id, dto));
    }

    @DeleteMapping("/{id}")
    @Auditable(action = AuditAction.DELETE, entityType = "Customer",
            description = "حذف عميل", idParam = "id")
    public ResponseEntity<Void> delete(@PathVariable Integer id) {
        customerService.delete(id);
        return ResponseEntity.noContent().build();
    }
}