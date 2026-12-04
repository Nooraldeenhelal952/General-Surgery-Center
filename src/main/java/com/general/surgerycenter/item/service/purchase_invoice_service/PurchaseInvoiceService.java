package com.general.surgerycenter.item.service.purchase_invoice_service;

import com.general.surgerycenter.item.request_dto.PurchaseInvoiceRequestDTO;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceResponseDTO;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceSummaryDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;

public interface PurchaseInvoiceService {

    PurchaseInvoiceResponseDTO createInvoiceWithItems(PurchaseInvoiceRequestDTO dto, Integer currentUserId);

    /**
     * ✨ جديد: تعديل فاتورة شراء بعد إنشائها.
     * - يرفض لو فيه أي deductions (حتى REVERSED) على أي دفعة
     * - Purge كامل → Rebuild
     */
    PurchaseInvoiceResponseDTO updateInvoice(Integer purchaseId,
                                             PurchaseInvoiceRequestDTO dto,
                                             Integer currentUserId);

    void cancelInvoice(Integer purchaseId);

    PurchaseInvoiceResponseDTO getInvoiceById(Integer purchaseId);

    void restoreInvoice(Integer purchaseId);

    void permanentDelete(Integer purchaseId);

    Page<PurchaseInvoiceResponseDTO> searchInvoices(String supplier, String supplierInvoiceNumber,
                                                    LocalDate dateFrom, LocalDate dateTo,
                                                    BigDecimal minTotal, BigDecimal maxTotal,
                                                    Integer itemId, Boolean deleted,
                                                    String createdBy,
                                                    Pageable pageable);



    Page<PurchaseInvoiceSummaryDTO> searchSummaries(
            String supplier,
            String supplierInvoiceNumber,
            LocalDate dateFrom,
            LocalDate dateTo,
            BigDecimal minTotal,
            BigDecimal maxTotal,
            Integer itemId,
            Boolean deleted,
            String createdBy,
            Pageable pageable);
}