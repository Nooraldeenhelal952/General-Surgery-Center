package com.general.surgerycenter.item.service.item_service;

import com.general.surgerycenter.item.request_dto.ItemRequestDTO;
import com.general.surgerycenter.item.response_dto.ItemPickerDTO;
import com.general.surgerycenter.item.response_dto.ItemResponseDTO;
import com.general.surgerycenter.item.response_dto.ItemSummaryDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public interface ItemService {

    /**
     * حذف صنف نهائياً (فقط إذا كان موقوفاً وليس له دفعات مرتبطة)
     */
    void permanentDeleteItem(Integer itemId);

    /**
     * Creates a new item from the settings page (Warehouse Manager).
     * Validates that the name is not empty, unitType exists, shelfLifeValue > 0,
     * and that no item with the same name already exists to prevent duplication.
     * Automatically sets createdAt and createdBy attributes.
     */
    ItemResponseDTO createItem(ItemRequestDTO dto, Integer currentUserId);

    /**
     * Updates details of an existing item (Name, Type, Category, Reorder level, Shelf life, etc.).
     * Note: Updating item details never affects existing batch data.
     * Purchase and minimum sale prices for existing batches remain unchanged.
     * Automatically updates the updatedAt field.
     */
    ItemResponseDTO updateItem(Integer itemId, ItemRequestDTO dto);

    /**
     * Deactivates an item via Soft Delete (isActive = false).
     * The record is retained in the database so historical batches remain available for reporting/auditing.
     * Rejects deactivation if there are active batches with a balance > 0 to prevent loss of live stock data.
     */
    void deactivateItem(Integer itemId);

    /**
     * Fetches a single item by its ID.
     * Throws an explicit Exception if the item is not found to prevent NullPointerExceptions downstream.
     */
    ItemResponseDTO getItemById(Integer itemId);

    /**
     * Dynamic search (by name, type, category, status) using ItemSpecification with pagination.
     * Primary method used by the Settings UI for filtering and display.
     */
    Page<ItemResponseDTO> searchItems(String name, String type, String category, Boolean isActive, Pageable pageable);

    /**
     * Calculates total available quantity for an item (sum of all active and non-expired batches).
     * Compared against reorderLevel to trigger "Low Stock" alerts.
     * Relies on ItemBatchRepository methods.
     */
    BigDecimal getCurrentAvailableQuantity(Integer itemId);

    /**
     * Updates the market price of an item (currentMarketPrice).
     * Triggered internally from PurchaseService upon registering a new incoming invoice.
     * Not directly invokable by end users.
     */
    void updateCurrentMarketPrice(Integer itemId, BigDecimal newPrice);

    void reactivateItem(Integer itemId);

    Map<Integer, BigDecimal> getBulkAvailableQuantities(List<Integer> itemIds);

    List<ItemPickerDTO> searchLite(String query, Integer limit);

    /**
     * أصناف منتهية (رصيد صالح = 0) لكن عندها تاريخ دفعات سابقة.
     * تُستخدم في صفحة الوارد لتعبئة فاتورة شراء سريعة.
     */
    List<ItemSummaryDTO> getOutOfStockItems();

    /**
     * أصناف على وشك النفاد (رصيد صالح > 0 لكن ≤ حد إعادة الطلب).
     * تُستخدم في صفحة الوارد لتعبئة فاتورة شراء سريعة.
     */
    List<ItemSummaryDTO> getLowStockItems();

    /**
     * ✨ جديد: آخر سعر شراء لصنف معين (من أحدث دفعة).
     * يُستخدم في صفحة الوارد لمقارنة السعر الحالي بآخر سعر شراء.
     *
     * @return Map فيه:
     *   - "lastPrice": BigDecimal أو null لو مفيش دفعات
     *   - "lastDate": LocalDate أو null
     */
    Map<String, Object> getLastPrice(Integer itemId);
}