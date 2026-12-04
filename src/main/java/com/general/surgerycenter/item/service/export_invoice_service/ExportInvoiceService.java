package com.general.surgerycenter.item.service.export_invoice_service;

import com.general.surgerycenter.item.request_dto.ExportInvoiceRequestDTO;
import com.general.surgerycenter.item.response_dto.AvailableSurgeryForDispenseDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceResponseDTO;
import com.general.surgerycenter.item.response_dto.ExportInvoiceSummaryDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public interface ExportInvoiceService {

    ExportInvoiceResponseDTO createDispenseInvoice(ExportInvoiceRequestDTO dto, Integer currentUserId);

    ExportInvoiceResponseDTO updateDispenseInvoice(Integer invoiceId,
                                                   ExportInvoiceRequestDTO dto,
                                                   Integer currentUserId);

    void processBatchDeductions(Integer invoiceItemId);

    void reverseDispenseInvoice(Integer invoiceId);

    void restoreDispenseInvoice(Integer invoiceId);

    void permanentDeleteInvoice(Integer invoiceId);

    void deleteAllInvoicesForSurgery(Integer surgeryId);

    ExportInvoiceResponseDTO getInvoiceById(Integer invoiceId);

    Map<Integer, ExportInvoiceResponseDTO> getInvoicesByIds(List<Integer> invoiceIds);

    Page<ExportInvoiceResponseDTO> searchInvoices(
            Integer invoiceId, Integer surgeryId,
            String patientFullName, String doctorFullName,
            String surgeryType, String roomNumber,
            LocalDate surgeryDateFrom, LocalDate surgeryDateTo,
            LocalDate exportDateFrom, LocalDate exportDateTo,
            Boolean showDeleted, Pageable pageable);

    /**
     * ✨ معدّل: العمليات المتاحة للصرف — كل العمليات مع flags (hasInvoice, hidden)
     *
     * @param includeHidden لو true → يرجع حتى المخفية، لو false → يستبعدها
     */
    List<AvailableSurgeryForDispenseDTO> getAvailableSurgeriesForDispense(boolean includeHidden);

    /**
     * ✨ جديد: إخفاء عملية من شاشة الصرف (يدوياً)
     */
    void hideSurgeryFromDispense(Integer surgeryId);

    /**
     * ✨ جديد: إظهار عملية مخفية
     */
    void showSurgeryInDispense(Integer surgeryId);

    boolean hasActiveInvoiceForSurgery(Integer surgeryId);
    void reverseActiveInvoiceForSurgery(Integer surgeryId);

    Page<ExportInvoiceSummaryDTO> searchSummary(
            Integer invoiceId, Integer surgeryId,
            String patientFullName, String doctorFullName,
            LocalDate exportDateFrom, LocalDate exportDateTo,
            Boolean showDeleted, Pageable pageable);

    Page<ExportInvoiceSummaryDTO> searchFreeSaleSummary(
            Integer invoiceId, String customerName,
            LocalDate exportDateFrom, LocalDate exportDateTo,
            Boolean showDeleted, Pageable pageable);
}