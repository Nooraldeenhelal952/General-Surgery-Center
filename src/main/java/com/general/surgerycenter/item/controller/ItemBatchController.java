package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.config.SecurityUtils;
import com.general.surgerycenter.item.entity.BatchStatus;
import com.general.surgerycenter.item.request_dto.BulkFEFORequestDTO;
import com.general.surgerycenter.item.response_dto.BulkItemBatchFEFOResponseDTO;
import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import com.general.surgerycenter.item.service.item_batch_service.ItemBatchService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/item-batches")
@RequiredArgsConstructor
public class ItemBatchController {

    private final ItemBatchService itemBatchService;
    private final SecurityUtils securityUtils;

    @GetMapping("/available-fefo/{itemId}")
    public ResponseEntity<List<ItemBatchResponseDTO>> getAvailableBatchesFEFO(@PathVariable Integer itemId) {
        return ResponseEntity.ok(itemBatchService.getAvailableBatchesFEFO(itemId));
    }

    @GetMapping("/search")
    public ResponseEntity<Page<ItemBatchResponseDTO>> searchBatches(
            @RequestParam(required = false) String batchNumber,
            @RequestParam(required = false) Integer itemId,
            @RequestParam(required = false) BatchStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate expiryFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate expiryTo,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(itemBatchService.searchBatches(batchNumber, itemId, status, expiryFrom, expiryTo, pageable));
    }

    @GetMapping("/expiring")
    public ResponseEntity<List<ItemBatchResponseDTO>> getExpiringBatches(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate today,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate warningDate) {
        return ResponseEntity.ok(itemBatchService.getExpiringBatches(today, warningDate));
    }

    /* ═══════════ ✨ التخلص من دفعة منتهية ═══════════ */
    @PostMapping("/{batchId}/write-off")
    @Auditable(action = AuditAction.WRITE_OFF, entityType = "ItemBatch",
            description = "التخلص من دفعة منتهية", idParam = "batchId")
    public ResponseEntity<String> writeOffExpiredBatch(@PathVariable Integer batchId) {
        Integer currentUserId = securityUtils.getCurrentUserId();
        itemBatchService.writeOffExpiredBatch(batchId, currentUserId);
        return ResponseEntity.ok("تم التخلص من الدفعة بنجاح");
    }

    /* ✨ Bulk FEFO — قراءة فقط */
    @PostMapping("/bulk-fefo")
    public ResponseEntity<List<BulkItemBatchFEFOResponseDTO>> getAvailableBatchesFEFOBulk(
            @Valid @RequestBody BulkFEFORequestDTO dto) {
        return ResponseEntity.ok(
                itemBatchService.getAvailableBatchesFEFOBulk(dto.getItemIds()));
    }

    // ✅ كل الدفعات (بدون فلتر) — للعرض في شاشة الصرف
    @GetMapping("/for-item/{itemId}")
    public ResponseEntity<List<ItemBatchResponseDTO>> getAllBatchesForItem(@PathVariable Integer itemId) {
        return ResponseEntity.ok(itemBatchService.getAllBatchesForItem(itemId));
    }
}