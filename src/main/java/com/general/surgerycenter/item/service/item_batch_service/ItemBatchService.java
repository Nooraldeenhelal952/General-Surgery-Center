package com.general.surgerycenter.item.service.item_batch_service;

import com.general.surgerycenter.item.request_dto.ItemBatchRequestDTO;
import com.general.surgerycenter.item.response_dto.BulkItemBatchFEFOResponseDTO;
import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import com.general.surgerycenter.item.entity.BatchStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface ItemBatchService {

    ItemBatchResponseDTO createBatchFromPurchase(ItemBatchRequestDTO dto, LocalDate invoiceDate);

    List<ItemBatchResponseDTO> getAvailableBatchesFEFO(Integer itemId);

    ItemBatchResponseDTO deductQuantity(Integer batchId, BigDecimal quantityToDeduct);

    ItemBatchResponseDTO restoreQuantity(Integer batchId, BigDecimal quantityToRestore);

    int markExpiredBatches(LocalDate today);

    List<ItemBatchResponseDTO> getExpiringBatches(LocalDate today, LocalDate warningDate);

    Page<ItemBatchResponseDTO> searchBatches(String batchNumber, Integer itemId, BatchStatus status,
                                             LocalDate expiryFrom, LocalDate expiryTo, Pageable pageable);

    List<BulkItemBatchFEFOResponseDTO> getAvailableBatchesFEFOBulk(List<Integer> itemIds);

    void writeOffExpiredBatch(Integer batchId, Integer currentUserId);
    public List<ItemBatchResponseDTO> getAllBatchesForItem(Integer itemId);

}