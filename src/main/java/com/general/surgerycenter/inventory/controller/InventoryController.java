package com.general.surgerycenter.inventory.controller;

import com.general.surgerycenter.inventory.entity.TransactionType;
import com.general.surgerycenter.inventory.response_dto.InventoryResponseDTO;
import com.general.surgerycenter.inventory.service.InventoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/inventory")
@RequiredArgsConstructor
public class InventoryController {

    private final InventoryService inventoryService;

    /**
     * ✅ بحث في حركات المخزون — يرجع DTO بدل Entity
     */
    @GetMapping("/transactions")
    public ResponseEntity<Page<InventoryResponseDTO>> getTransactions(
            @RequestParam(required = false) Integer batchId,
            @RequestParam(required = false) TransactionType transactionType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) Integer itemId,
            @PageableDefault(size = 20) Pageable pageable) {

        Page<InventoryResponseDTO> result = inventoryService.searchTransactions(
                batchId, transactionType, fromDate, toDate, itemId, pageable);
        return ResponseEntity.ok(result);
    }

    /**
     * ✅ جديد: جلب حركة واحدة بالـ ID
     */
    @GetMapping("/transactions/{transactionId}")
    public ResponseEntity<InventoryResponseDTO> getTransactionById(
            @PathVariable Integer transactionId) {
        return ResponseEntity.ok(inventoryService.getTransactionById(transactionId));
    }
}