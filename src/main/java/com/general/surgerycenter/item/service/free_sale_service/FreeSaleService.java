package com.general.surgerycenter.item.service.free_sale_service;

import com.general.surgerycenter.item.request_dto.FreeSaleRequestDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceResponseDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;

public interface FreeSaleService {

    ExportInvoiceResponseDTO createFreeSale(FreeSaleRequestDTO dto, Integer currentUserId);

    ExportInvoiceResponseDTO updateFreeSale(Integer invoiceId,
                                            FreeSaleRequestDTO dto,
                                            Integer currentUserId);

    Page<ExportInvoiceResponseDTO> searchFreeSales(
            Integer invoiceId,
            String customerName,
            LocalDate exportDateFrom,
            LocalDate exportDateTo,
            Boolean showDeleted,
            Pageable pageable);

    ExportInvoiceResponseDTO getById(Integer invoiceId);

    void reverseFreeSale(Integer invoiceId);

    /** ✨ جديد: استعادة فاتورة بيع حر ملغاة */
    void restoreFreeSale(Integer invoiceId);

    void permanentDeleteFreeSale(Integer invoiceId);
}