package com.general.surgerycenter.accountant.service;

import com.general.surgerycenter.accountant.dto.AccountantRevenueSummaryDTO;
import com.general.surgerycenter.accountant.dto.MonthlyRevenueDTO;
import com.general.surgerycenter.item.entity.ExportInvoice;
import com.general.surgerycenter.item.repository.ExportInvoiceRepository;
import com.general.surgerycenter.item.response_dto.ExportInvoiceResponseDTO;
import com.general.surgerycenter.item.service.export_invoice_service.ExportInvoiceService;
import com.general.surgerycenter.surgery.dto.PatientInvoiceMapper;
import com.general.surgerycenter.surgery.dto.PatientInvoiceResponseDTO;
import com.general.surgerycenter.surgery.repository.PatientInvoiceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AccountantRevenueServiceImpl implements AccountantRevenueService {

    private final ExportInvoiceRepository exportInvoiceRepository;
    private final PatientInvoiceRepository patientInvoiceRepository;
    private final ExportInvoiceService exportInvoiceService;
    private final PatientInvoiceMapper patientInvoiceMapper;

    private static final BigDecimal ZERO = BigDecimal.ZERO;
    private static BigDecimal nz(BigDecimal v) { return v == null ? ZERO : v; }

    // ═══════════════════════════════════════════════════════════
    //  Summary
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public AccountantRevenueSummaryDTO getSummary(LocalDate from, LocalDate to) {

        BigDecimal warehouseRevenue = nz(exportInvoiceRepository.sumWarehouseRevenue(from, to));
        long       warehouseCount   = exportInvoiceRepository.countWarehouseInvoices(from, to);

        BigDecimal surgeryRevenue  = nz(exportInvoiceRepository.sumSurgeryRevenue(from, to));
        BigDecimal surgeryProfit   = nz(exportInvoiceRepository.sumSurgeryProfit(from, to));
        BigDecimal freeSaleRevenue = nz(exportInvoiceRepository.sumFreeSaleRevenue(from, to));
        BigDecimal freeSaleProfit  = nz(exportInvoiceRepository.sumFreeSaleProfit(from, to));
        long surgeryCount  = exportInvoiceRepository.countSurgeryInvoices(from, to);
        long freeSaleCount = exportInvoiceRepository.countFreeSaleInvoices(from, to);

        // ✅ FIX: ضمان إن surgeryProfit + freeSaleProfit == warehouseProfit في الـ UI
        //    السبب: الاستعلامات منفصلة، وأي rounding/edge case يخليهم يختلفوا
        //    → الـ UI بيعرض sub-rows مش بتطابق الإجمالي
        BigDecimal warehouseProfit = surgeryProfit.add(freeSaleProfit);

        // defensive check — لو فيه فرق مع الاستعلام المستقل، ده مؤشر على مشكلة بيانات
        BigDecimal dbWarehouseProfit = nz(exportInvoiceRepository.sumWarehouseProfit(from, to));
        if (warehouseProfit.compareTo(dbWarehouseProfit) != 0) {
            log.warn("⚠️ عدم تطابق profit: surgery({}) + freeSale({}) = {} ≠ sumWarehouseProfit({})",
                    surgeryProfit, freeSaleProfit, warehouseProfit, dbWarehouseProfit);
        }

        BigDecimal receptionTotal = nz(patientInvoiceRepository.sumReceptionTotal(from, to));
        long       receptionCount = patientInvoiceRepository.countReceptionInvoices(from, to);

        List<MonthlyRevenueDTO> monthly = buildMonthly(from, to);

        BigDecimal grandTotal = warehouseRevenue.add(receptionTotal);

        return AccountantRevenueSummaryDTO.builder()
                .warehouseRevenue(warehouseRevenue)
                .warehouseProfit(warehouseProfit)
                .warehouseInvoiceCount(warehouseCount)
                .surgeryRevenue(surgeryRevenue)
                .surgeryInvoiceCount(surgeryCount)
                .surgeryProfit(surgeryProfit)
                .freeSaleRevenue(freeSaleRevenue)
                .freeSaleInvoiceCount(freeSaleCount)
                .freeSaleProfit(freeSaleProfit)
                .receptionTotal(receptionTotal)
                .receptionInvoiceCount(receptionCount)
                .grandTotal(grandTotal)
                .monthly(monthly)
                .build();
    }

    // ═══════════════════════════════════════════════════════════
    //  Monthly
    // ═══════════════════════════════════════════════════════════
    private List<MonthlyRevenueDTO> buildMonthly(LocalDate from, LocalDate to) {
        Map<String, BigDecimal[]> map = new TreeMap<>();

        for (Object[] row : exportInvoiceRepository.sumWarehouseByTypeAndMonth(from, to)) {
            String ym = String.valueOf(row[0]);
            BigDecimal surgery  = toBD(row[1]);
            BigDecimal freeSale = toBD(row[2]);
            BigDecimal total    = surgery.add(freeSale);

            BigDecimal[] arr = map.computeIfAbsent(ym, k -> new BigDecimal[]{ZERO, ZERO, ZERO, ZERO});
            arr[0] = total;
            arr[1] = surgery;
            arr[2] = freeSale;
        }

        for (Object[] row : patientInvoiceRepository.sumReceptionByMonth(from, to)) {
            String ym = String.valueOf(row[0]);
            BigDecimal amt = toBD(row[1]);
            map.computeIfAbsent(ym, k -> new BigDecimal[]{ZERO, ZERO, ZERO, ZERO})[3] = amt;
        }

        DateTimeFormatter outputFmt = DateTimeFormatter.ofPattern("MMMM yyyy", new Locale("ar"));

        return map.entrySet().stream()
                .map(e -> {
                    YearMonth ym = YearMonth.parse(e.getKey());
                    BigDecimal warehouseTotal = e.getValue()[0];
                    BigDecimal surgery        = e.getValue()[1];
                    BigDecimal freeSale       = e.getValue()[2];
                    BigDecimal reception      = e.getValue()[3];

                    return MonthlyRevenueDTO.builder()
                            .month(e.getKey())
                            .monthLabel(ym.atDay(1).format(outputFmt))
                            .warehouseRevenue(warehouseTotal)
                            .surgeryRevenue(surgery)
                            .freeSaleRevenue(freeSale)
                            .receptionRevenue(reception)
                            .total(warehouseTotal.add(reception))
                            .build();
                })
                .collect(Collectors.toList());
    }

    private BigDecimal toBD(Object v) {
        return v == null ? ZERO : new BigDecimal(v.toString());
    }

    // ═══════════════════════════════════════════════════════════
    //  Warehouse Invoices (Paginated)
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public Page<ExportInvoiceResponseDTO> getWarehouseInvoices(LocalDate from, LocalDate to, Pageable pageable) {

        Page<ExportInvoice> page = exportInvoiceRepository.findActiveByExportDateBetweenPaged(from, to, pageable);

        if (page.isEmpty()) {
            return new PageImpl<>(Collections.emptyList(), pageable, 0);
        }

        List<Integer> ids = page.getContent().stream()
                .map(ExportInvoice::getInvoiceId)
                .toList();

        Map<Integer, ExportInvoiceResponseDTO> dtoMap = exportInvoiceService.getInvoicesByIds(ids);

        Map<Integer, Long> itemsCountMap = exportInvoiceRepository.countItemsByInvoiceIds(ids).stream()
                .collect(Collectors.toMap(
                        r -> (Integer) r[0],
                        r -> ((Number) r[1]).longValue()
                ));

        Map<Integer, Long> equipCountMap = exportInvoiceRepository.countEquipmentByInvoiceIds(ids).stream()
                .collect(Collectors.toMap(
                        r -> (Integer) r[0],
                        r -> ((Number) r[1]).longValue()
                ));

        List<ExportInvoiceResponseDTO> dtos = page.getContent().stream()
                .map(inv -> {
                    ExportInvoiceResponseDTO dto = dtoMap.get(inv.getInvoiceId());
                    if (dto == null) {
                        log.warn("فاتورة صرف #{} غير متاحة في الـ batch", inv.getInvoiceId());
                        return null;
                    }
                    dto.setItemsCount(itemsCountMap.getOrDefault(inv.getInvoiceId(), 0L).intValue());
                    dto.setEquipmentCount(equipCountMap.getOrDefault(inv.getInvoiceId(), 0L).intValue());
                    return dto;
                })
                .filter(Objects::nonNull)
                .toList();

        // ✅ FIX: كشف الفواتير المفقودة بصوت عالي — بدل ما تختفي بصمت
        int originalPageSize = page.getContent().size();
        int returnedSize = dtos.size();

        if (returnedSize < originalPageSize) {
            log.error("❌ فقد {} فاتورة أثناء batch fetch — الصفحة {} (المطلوب: {}, المرتجع: {})",
                    originalPageSize - returnedSize, page.getNumber(),
                    originalPageSize, returnedSize);
        }

        return new PageImpl<>(dtos, pageable, page.getTotalElements());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PatientInvoiceResponseDTO> getReceptionInvoices(LocalDate from, LocalDate to, Pageable pageable) {
        return patientInvoiceRepository
                .findBySurgeryDateBetweenPaged(from, to, pageable)
                .map(patientInvoiceMapper::toResponseDTO);
    }
}