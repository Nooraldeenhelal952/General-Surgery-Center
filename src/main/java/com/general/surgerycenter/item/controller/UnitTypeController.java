package com.general.surgerycenter.item.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.item.entity.UnitType;
import com.general.surgerycenter.item.repository.ItemRepository;
import com.general.surgerycenter.item.repository.UnitTypeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/unit-types")
@RequiredArgsConstructor
public class UnitTypeController {

    private final UnitTypeRepository unitTypeRepository;
    private final ItemRepository itemRepository;

    @GetMapping
    public List<UnitType> getAllUnitTypes() {
        return unitTypeRepository.findAll();
    }

    @PostMapping
    @Auditable(action = AuditAction.CREATE, entityType = "UnitType",
            description = "إضافة وحدة قياس جديدة")
    public ResponseEntity<UnitType> createUnitType(@RequestBody UnitType unitType) {
        unitType.setUnitTypeId(null);
        UnitType saved = unitTypeRepository.save(unitType);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @DeleteMapping("/{id}")
    @Auditable(action = AuditAction.DELETE, entityType = "UnitType",
            description = "حذف وحدة قياس", idParam = "id")
    public ResponseEntity<Void> deleteUnitType(@PathVariable Integer id) {
        boolean used = itemRepository.existsByUnitTypeUnitTypeId(id);
        if (used) {
            throw new IllegalStateException("لا يمكن حذف وحدة القياس لأنها مستخدمة في أصناف موجودة.");
        }
        unitTypeRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}