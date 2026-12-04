package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.item.request_dto.ItemRequestDTO;
import com.general.surgerycenter.item.response_dto.ItemPickerDTO;
import com.general.surgerycenter.item.response_dto.ItemResponseDTO;
import com.general.surgerycenter.item.response_dto.ItemSummaryDTO;
import com.general.surgerycenter.item.service.item_service.ItemService;
import com.general.surgerycenter.config.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/items")
@RequiredArgsConstructor
public class ItemController {

    private final ItemService itemService;
    private final SecurityUtils securityUtils;

    @PostMapping("/create")
    @Auditable(action = AuditAction.CREATE, entityType = "Item",
            description = "إضافة صنف جديد")
    public ResponseEntity<ItemResponseDTO> createItem(
            @Valid @RequestBody ItemRequestDTO dto) {
        Integer currentUserId = securityUtils.getCurrentUserId();
        ItemResponseDTO created = itemService.createItem(dto, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/update/{itemId}")
    @Auditable(action = AuditAction.UPDATE, entityType = "Item",
            description = "تعديل صنف", idParam = "itemId")
    public ResponseEntity<ItemResponseDTO> updateItem(
            @PathVariable Integer itemId,
            @Valid @RequestBody ItemRequestDTO dto) {
        return ResponseEntity.ok(itemService.updateItem(itemId, dto));
    }

    @PatchMapping("/deactivate/{itemId}")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "Item",
            description = "إيقاف صنف", idParam = "itemId")
    public ResponseEntity<String> deactivateItem(@PathVariable Integer itemId) {
        itemService.deactivateItem(itemId);
        return ResponseEntity.ok("تم إيقاف الصنف بنجاح | Item deactivated successfully");
    }

    @PatchMapping("/reactivate/{itemId}")
    @Auditable(action = AuditAction.RESTORE, entityType = "Item",
            description = "إعادة تنشيط صنف", idParam = "itemId")
    public ResponseEntity<String> reactivateItem(@PathVariable Integer itemId) {
        itemService.reactivateItem(itemId);
        return ResponseEntity.ok("تم إعادة تنشيط الصنف بنجاح | Item reactivated successfully");
    }

    @DeleteMapping("/permanent/{itemId}")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "Item",
            description = "حذف نهائي لصنف", idParam = "itemId")
    public ResponseEntity<String> permanentDeleteItem(@PathVariable Integer itemId) {
        itemService.permanentDeleteItem(itemId);
        return ResponseEntity.ok("تم حذف الصنف نهائياً");
    }

    // ─── قراءة ─────────────────────────────────

    @GetMapping("/{itemId}")
    public ResponseEntity<ItemResponseDTO> getItemById(@PathVariable Integer itemId) {
        return ResponseEntity.ok(itemService.getItemById(itemId));
    }

    /**
     * ✨ إرجاع السلوك الأصلي: لو isActive مش مبعوت → يرجّع الكل (نشط + موقوف).
     *    الـ UI (items.js) هي اللي يحدد الفلتر بنفسه:
     *      - "نشط"   → يبعت isActive=true
     *      - "موقوف" → يبعت isActive=false
     *      - "الكل"  → ميبعتش isActive خالص
     */
    @GetMapping("/search")
    public ResponseEntity<Page<ItemResponseDTO>> searchItems(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Boolean isActive,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(itemService.searchItems(name, type, category, isActive, pageable));
    }

    @GetMapping("/{itemId}/available-quantity")
    public ResponseEntity<BigDecimal> getCurrentAvailableQuantity(@PathVariable Integer itemId) {
        return ResponseEntity.ok(itemService.getCurrentAvailableQuantity(itemId));
    }

    /**
     * ✨ جديد: آخر سعر شراء لصنف معين — يُستخدم في imports.js
     *    لعرض تنبيه/إنذار عند اختلاف السعر عن آخر شراء.
     */
    @GetMapping("/{itemId}/last-price")
    public ResponseEntity<Map<String, Object>> getLastPrice(@PathVariable Integer itemId) {
        return ResponseEntity.ok(itemService.getLastPrice(itemId));
    }

    @PostMapping("/quantities/bulk")
    public ResponseEntity<Map<Integer, BigDecimal>> getBulkQuantities(
            @RequestBody List<Integer> itemIds) {
        return ResponseEntity.ok(itemService.getBulkAvailableQuantities(itemIds));
    }

    @GetMapping("/search-lite")
    public ResponseEntity<List<ItemPickerDTO>> searchLite(
            @RequestParam String query,
            @RequestParam(defaultValue = "20") Integer limit) {
        return ResponseEntity.ok(itemService.searchLite(query, limit));
    }

    @GetMapping("/out-of-stock")
    public ResponseEntity<List<ItemSummaryDTO>> getOutOfStockItems() {
        return ResponseEntity.ok(itemService.getOutOfStockItems());
    }

    @GetMapping("/low-stock")
    public ResponseEntity<List<ItemSummaryDTO>> getLowStockItems() {
        return ResponseEntity.ok(itemService.getLowStockItems());
    }
}