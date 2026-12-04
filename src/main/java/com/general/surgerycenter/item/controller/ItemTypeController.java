package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.item.entity.ItemType;
import com.general.surgerycenter.item.repository.ItemTypeRepository;
import com.general.surgerycenter.item.repository.ItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/types")
@RequiredArgsConstructor
public class ItemTypeController {

    private final ItemTypeRepository typeRepository;
    private final ItemRepository itemRepository;

    @GetMapping
    public List<ItemType> getAllTypes() {
        return typeRepository.findAll();
    }

    @PostMapping
    @Auditable(action = AuditAction.CREATE, entityType = "ItemType",
            description = "إضافة نوع أصناف جديد")
    public ResponseEntity<ItemType> createType(@RequestBody ItemType type) {
        type.setTypeId(null);
        ItemType saved = typeRepository.save(type);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @DeleteMapping("/{id}")
    @Auditable(action = AuditAction.DELETE, entityType = "ItemType",
            description = "حذف نوع أصناف", idParam = "id")
    public ResponseEntity<Void> deleteType(@PathVariable Integer id) {
        boolean isUsed = itemRepository.existsByTypeTypeId(id);
        if (isUsed) {
            throw new IllegalStateException("لا يمكن حذف النوع لأنه مستخدم في أصناف موجودة.");
        }
        typeRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}