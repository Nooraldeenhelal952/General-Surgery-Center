package com.general.surgerycenter.inventory.service;

import com.general.surgerycenter.inventory.entity.TransactionType;
import com.general.surgerycenter.inventory.response_dto.InventoryResponseDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;

public interface InventoryService {

    Page<InventoryResponseDTO> searchTransactions(
            Integer batchId,
            TransactionType transactionType,
            LocalDate fromDate,
            LocalDate toDate,
            Integer itemId,
            Pageable pageable);

    InventoryResponseDTO getTransactionById(Integer transactionId);
}