package com.general.surgerycenter.item.service.item_service;

import com.general.surgerycenter.item.entity.*;
import com.general.surgerycenter.item.exception.*;
import com.general.surgerycenter.item.repository.*;
import com.general.surgerycenter.item.request_dto.ItemRequestDTO;
import com.general.surgerycenter.item.response_dto.ItemPickerDTO;
import com.general.surgerycenter.item.response_dto.ItemResponseDTO;
import com.general.surgerycenter.item.response_dto.ItemSummaryDTO;
import com.general.surgerycenter.item.specification.ItemSpecification;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.exception.UserNotFoundException;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class ItemServiceImpl implements ItemService {

    private final ItemRepository itemRepository;
    private final ItemBatchRepository itemBatchRepository;
    private final UnitTypeRepository unitTypeRepository;
    private final UserAccountRepository userRepository;
    private final ItemCategoryRepository itemCategoryRepository;
    private final ItemTypeRepository itemTypeRepository;
    private final Clock clock;

    @Override
    @Transactional
    public ItemResponseDTO createItem(ItemRequestDTO dto, Integer currentUserId) {

        if (dto.getItemName() == null || dto.getItemName().trim().isEmpty()) {
            throw new ItemRequiredException("اسم الصنف مطلوب ولا يمكن أن يكون فارغاً | Item name is required");
        }

        boolean exists = itemRepository.existsByItemNameIgnoreCase(dto.getItemName().trim());
        if (exists) {
            throw new DuplicatedItemNameException("يوجد صنف مسجل بنفس هذا الاسم بالفعل: " + dto.getItemName());
        }

        ItemCategory category = itemCategoryRepository.findById(dto.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("الفئة غير موجودة | Category not found: " + dto.getCategoryId()));

        ItemType type = null;
        if (dto.getTypeId() != null) {
            type = itemTypeRepository.findById(dto.getTypeId())
                    .orElseThrow(() -> new ResourceNotFoundException("النوع غير موجود | Type not found: " + dto.getTypeId()));
        }

        UserAccount currentUser = userRepository.findById(currentUserId)
                .orElseThrow(() -> new UserNotFoundException("المستخدم غير موجود | User not found: " + currentUserId));

        UnitType unitType = unitTypeRepository.findById(dto.getUnitTypeId())
                .orElseThrow(() -> new UnitRequiredException("وحدة القياس غير موجودة | Unit of measurement not found: " + dto.getUnitTypeId()));

        if (dto.getShelfLifeValue() == null || dto.getShelfLifeValue() <= 0) {
            throw new IllegalArgumentException("مدة الصلاحية يجب أن تكون أكبر من الصفر | Shelf life must be greater than zero");
        }

        Item item = Item.builder()
                .itemName(dto.getItemName().trim())
                .category(category)
                .type(type)
                .unitType(unitType)
                .shelfLifeValue(dto.getShelfLifeValue())
                .shelfLifeUnit(dto.getShelfLifeUnit())
                .reorderLevel(dto.getReorderLevel())
                .createdBy(currentUser)
                .isActive(true)
                .build();

        Item savedItem = itemRepository.save(item);
        log.info("تم إضافة صنف جديد: {} (ID: {})", savedItem.getItemName(), savedItem.getItemId());

        return mapToResponseDTO(savedItem);
    }

    @Override
    @Transactional
    public ItemResponseDTO updateItem(Integer itemId, ItemRequestDTO dto) {

        Item existingItem = itemRepository.findById(itemId)
                .orElseThrow(() -> new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId));

        if (dto.getItemName() != null && !dto.getItemName().trim().isEmpty()) {
            String newName = dto.getItemName().trim();
            if (!newName.equalsIgnoreCase(existingItem.getItemName())) {
                boolean exists = itemRepository.existsByItemNameIgnoreCase(newName);
                if (exists) {
                    throw new DuplicatedItemNameException("يوجد صنف آخر مسجل بنفس هذا الاسم: " + newName);
                }
                existingItem.setItemName(newName);
            }
        }

        if (dto.getCategoryId() != null) {
            ItemCategory category = itemCategoryRepository.findById(dto.getCategoryId())
                    .orElseThrow(() -> new ResourceNotFoundException("الفئة غير موجودة | Category not found: " + dto.getCategoryId()));
            existingItem.setCategory(category);
        }

        if (dto.getTypeId() != null) {
            ItemType type = itemTypeRepository.findById(dto.getTypeId())
                    .orElseThrow(() -> new ResourceNotFoundException("النوع غير موجود | Type not found: " + dto.getTypeId()));
            existingItem.setType(type);
        }

        if (dto.getUnitTypeId() != null) {
            UnitType unitType = unitTypeRepository.findById(dto.getUnitTypeId())
                    .orElseThrow(() -> new UnitRequiredException("وحدة القياس غير موجودة | Unit not found: " + dto.getUnitTypeId()));
            existingItem.setUnitType(unitType);
        }

        if (dto.getShelfLifeValue() != null && dto.getShelfLifeValue() > 0) {
            existingItem.setShelfLifeValue(dto.getShelfLifeValue());
        }
        if (dto.getShelfLifeUnit() != null) {
            existingItem.setShelfLifeUnit(dto.getShelfLifeUnit());
        }
        if (dto.getReorderLevel() != null) {
            existingItem.setReorderLevel(dto.getReorderLevel());
        }

        Item updatedItem = itemRepository.save(existingItem);
        log.info("تم تحديث الصنف رقم: {}", itemId);

        return mapToResponseDTO(updatedItem);
    }

    @Override
    @Transactional
    public void deactivateItem(Integer itemId) {

        Item item = itemRepository.findById(itemId)
                .orElseThrow(() -> new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId));

        BigDecimal remainingQuantity = itemBatchRepository.getAnyRemainingQuantity(itemId);

        if (remainingQuantity != null && remainingQuantity.compareTo(BigDecimal.ZERO) > 0) {
            throw new ItemIsUsedException(
                    "لا يمكن إيقاف الصنف لأنه يحتوي على رصيد في المخزن | Cannot deactivate item with remaining stock");
        }

        item.setIsActive(false);
        itemRepository.save(item);
        log.warn("تم إيقاف الصنف رقم: {}", itemId);
    }

    @Override
    @Transactional(readOnly = true)
    public ItemResponseDTO getItemById(Integer itemId) {
        Item item = itemRepository.findById(itemId)
                .orElseThrow(() -> new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId));

        ItemResponseDTO dto = mapToResponseDTO(item);

        BigDecimal qty = itemBatchRepository.getValidAvailableQuantity(itemId, LocalDate.now(clock));
        dto.setCurrentQuantity(qty != null ? qty : BigDecimal.ZERO);

        return dto;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ItemResponseDTO> searchItems(String name, String typeName, String categoryName,
                                             Boolean isActive, Pageable pageable) {
        Specification<Item> spec = ItemSpecification.filterItems(name, typeName, categoryName, isActive);
        return itemRepository.findAll(spec, pageable)
                .map(this::mapToResponseDTO);
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getCurrentAvailableQuantity(Integer itemId) {
        if (!itemRepository.existsById(itemId)) {
            throw new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId);
        }
        BigDecimal qty = itemBatchRepository.getValidAvailableQuantity(itemId, LocalDate.now(clock));
        return qty != null ? qty : BigDecimal.ZERO;
    }

    @Override
    @Transactional
    public void updateCurrentMarketPrice(Integer itemId, BigDecimal newPrice) {
        if (newPrice == null || newPrice.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ItemPriceMustBeLargerThanZEROException(
                    "السعر يجب أن يكون أكبر من الصفر | Price must be greater than zero");
        }

        if (!itemRepository.existsById(itemId)) {
            throw new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId);
        }

        log.debug("استدعاء updateCurrentMarketPrice للصنف {} بسعر {} (لا يوجد حقل سعر حاليًا)",
                itemId, newPrice);
    }

    @Override
    @Transactional
    public void reactivateItem(Integer itemId) {
        Item item = itemRepository.findById(itemId)
                .orElseThrow(() -> new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId));

        if (Boolean.TRUE.equals(item.getIsActive())) {
            throw new IllegalStateException("هذا الصنف نشط بالفعل | This item is already active");
        }

        item.setIsActive(true);
        itemRepository.save(item);
        log.info("تم إعادة تنشيط الصنف رقم: {}", itemId);
    }

    @Override
    @Transactional
    public void permanentDeleteItem(Integer itemId) {
        Item item = itemRepository.findById(itemId)
                .orElseThrow(() -> new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId));

        if (Boolean.TRUE.equals(item.getIsActive())) {
            throw new IllegalStateException("لا يمكن حذف صنف نشط. قم بإيقافه أولاً.");
        }

        boolean hasBatches = itemBatchRepository.existsByItemItemId(itemId);
        if (hasBatches) {
            throw new IllegalStateException("لا يمكن حذف الصنف لأنه يحتوي على دفعات مرتبطة (حتى لو كانت منتهية).");
        }

        itemRepository.delete(item);
        log.warn("تم حذف الصنف رقم {} نهائياً", itemId);
    }

    private ItemResponseDTO mapToResponseDTO(Item item) {
        String createdByUsername = null;
        if (item.getCreatedBy() != null) {
            try {
                createdByUsername = item.getCreatedBy().getUsername();
            } catch (jakarta.persistence.EntityNotFoundException e) {
                log.warn("المستخدم المرتبط بالصنف [{}] غير موجود", item.getItemId());
                createdByUsername = "مستخدم محذوف";
            } catch (Exception e) {
                log.warn("فشل تحميل المستخدم للصنف [{}]: {}", item.getItemId(), e.getMessage());
                createdByUsername = "غير معروف";
            }
        }

        return ItemResponseDTO.builder()
                .itemId(item.getItemId())
                .itemName(item.getItemName())
                .categoryId(item.getCategory() != null ? item.getCategory().getCategoryId() : null)
                .typeId(item.getType() != null ? item.getType().getTypeId() : null)
                .unitTypeId(item.getUnitType() != null ? item.getUnitType().getUnitTypeId() : null)
                .categoryName(item.getCategory() != null ? item.getCategory().getCategoryName() : null)
                .typeName(item.getType() != null ? item.getType().getTypeName() : null)
                .unitTypeName(item.getUnitType() != null ? item.getUnitType().getUnitName() : null)
                .shelfLifeValue(item.getShelfLifeValue())
                .shelfLifeUnit(item.getShelfLifeUnit())
                .reorderLevel(item.getReorderLevel())
                .isActive(item.getIsActive())
                .createdByUsername(createdByUsername)
                .createdAt(item.getCreatedAt())
                .updatedAt(item.getUpdatedAt())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Integer, BigDecimal> getBulkAvailableQuantities(List<Integer> itemIds) {
        if (itemIds == null || itemIds.isEmpty()) return Map.of();

        LocalDate today = LocalDate.now(clock);
        Map<Integer, BigDecimal> result = new HashMap<>();
        for (Integer id : itemIds) result.put(id, BigDecimal.ZERO);

        itemBatchRepository.findValidQuantitiesGrouped(itemIds, today)
                .forEach(row -> {
                    Integer id = (Integer) row[0];
                    BigDecimal qty = (BigDecimal) row[1];
                    result.put(id, qty != null ? qty : BigDecimal.ZERO);
                });

        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ItemPickerDTO> searchLite(String query, Integer limit) {
        if (query == null || query.trim().isEmpty()) return List.of();
        int safeLimit = (limit == null || limit <= 0) ? 20 : Math.min(limit, 100);
        return itemRepository.searchLite(query.trim(), PageRequest.of(0, safeLimit));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ItemSummaryDTO> getOutOfStockItems() {
        return itemRepository.findOutOfStockWithHistory(LocalDate.now(clock));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ItemSummaryDTO> getLowStockItems() {
        return itemRepository.findLowStockNonZeroWithQuantity(LocalDate.now(clock));
    }

    /**
     * ✨ جديد: آخر سعر شراء لصنف معين — من أحدث دفعة (حسب receivedDate).
     *    يُستخدم في imports.js لمقارنة السعر الحالي بآخر سعر شراء.
     */
    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> getLastPrice(Integer itemId) {
        if (!itemRepository.existsById(itemId)) {
            throw new ItemNotFoundException("الصنف غير موجود | Item not found: " + itemId);
        }

        return itemBatchRepository
                .findTopByItemItemIdOrderByReceivedDateDesc(itemId)
                .map(b -> {
                    Map<String, Object> result = new HashMap<>();
                    result.put("lastPrice", b.getPurchasePrice());
                    result.put("lastDate", b.getReceivedDate());
                    return result;
                })
                .orElseGet(() -> {
                    Map<String, Object> empty = new HashMap<>();
                    empty.put("lastPrice", null);
                    empty.put("lastDate", null);
                    return empty;
                });
    }
}