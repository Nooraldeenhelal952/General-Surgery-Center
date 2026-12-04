package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.item.entity.ItemCategory;
import com.general.surgerycenter.item.repository.ItemCategoryRepository;
import com.general.surgerycenter.item.repository.ItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
@RequiredArgsConstructor
public class ItemCategoryController {

    private final ItemCategoryRepository categoryRepository;
    private final ItemRepository itemRepository;

    @GetMapping
    public List<ItemCategory> getAllCategories() {
        return categoryRepository.findAll();
    }

    @PostMapping
    @Auditable(action = AuditAction.CREATE, entityType = "ItemCategory",
            description = "إضافة فئة أصناف جديدة")
    public ResponseEntity<ItemCategory> createCategory(@RequestBody ItemCategory category) {
        category.setCategoryId(null);
        ItemCategory saved = categoryRepository.save(category);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @DeleteMapping("/{id}")
    @Auditable(action = AuditAction.DELETE, entityType = "ItemCategory",
            description = "حذف فئة أصناف", idParam = "id")
    public ResponseEntity<Void> deleteCategory(@PathVariable Integer id) {
        boolean isUsed = itemRepository.existsByCategoryCategoryId(id);
        if (isUsed) {
            throw new IllegalStateException("لا يمكن حذف الفئة لأنها مستخدمة في أصناف موجودة.");
        }
        categoryRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}