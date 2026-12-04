package com.general.surgerycenter.maintenance.service;

import com.general.surgerycenter.maintenance.dto.*;
import com.general.surgerycenter.maintenance.entity.MaintenanceRecord;
import com.general.surgerycenter.maintenance.entity.MaintenanceType;
import com.general.surgerycenter.maintenance.exception.*;
import com.general.surgerycenter.maintenance.repository.MaintenanceRecordRepository;
import com.general.surgerycenter.maintenance.repository.MaintenanceTypeRepository;
import com.general.surgerycenter.maintenance.specification.MaintenanceSpecification;
import com.general.surgerycenter.room.entity.Room;
import com.general.surgerycenter.room.exception.RoomNumberNotFoundException;
import com.general.surgerycenter.room.repository.RoomRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class MaintenanceServiceImpl implements MaintenanceService {

    private final MaintenanceRecordRepository maintenanceRepository;
    private final MaintenanceTypeRepository maintenanceTypeRepository;
    private final RoomRepository roomRepository;

    private static final BigDecimal ZERO = BigDecimal.ZERO;
    private static BigDecimal nz(BigDecimal v) { return v == null ? ZERO : v; }

    // ═══════════════════════════════════════════════════════════
    //  1. Create
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional
    public MaintenanceResponseDTO create(MaintenanceRequestDTO dto) {

        validateRequest(dto, true);

        MaintenanceType type = maintenanceTypeRepository.findById(dto.getMaintenanceTypeId())
                .orElseThrow(() -> new MaintenanceTypeNotFoundException(dto.getMaintenanceTypeId()));

        if (Boolean.FALSE.equals(type.getIsActive())) {
            throw new IllegalStateException("نوع الصيانة معطّل حالياً: " + type.getName());
        }

        Room room = null;
        if (dto.getRoomId() != null) {
            room = roomRepository.findById(dto.getRoomId())
                    .orElseThrow(() -> new RoomNumberNotFoundException(
                            "الغرفة غير موجودة برقم: " + dto.getRoomId()));
        }

        MaintenanceRecord record = MaintenanceRecord.builder()
                .maintenanceType(type)
                .maintenanceDate(dto.getMaintenanceDate())
                .price(dto.getPrice())
                .room(room)
                .notes(dto.getNotes() == null ? null : dto.getNotes().trim())
                .build();

        MaintenanceRecord saved = maintenanceRepository.save(record);

        log.info("تم تسجيل صيانة جديدة #{} — {} — {} ج.م — {}",
                saved.getId(), type.getName(), saved.getPrice(),
                room != null ? "غرفة: " + room.getRoomNumber() : "عامة");

        return mapToDTO(saved);
    }

    // ═══════════════════════════════════════════════════════════
    //  2. Update
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional
    public MaintenanceResponseDTO update(Integer id, MaintenanceRequestDTO dto) {

        MaintenanceRecord record = maintenanceRepository.findById(id)
                .orElseThrow(() -> new MaintenanceRecordNotFoundException(id));

        validateRequest(dto, false);

        if (dto.getMaintenanceTypeId() != null) {
            Integer currentTypeId = record.getMaintenanceType() != null
                    ? record.getMaintenanceType().getId() : null;

            if (!dto.getMaintenanceTypeId().equals(currentTypeId)) {
                MaintenanceType type = maintenanceTypeRepository.findById(dto.getMaintenanceTypeId())
                        .orElseThrow(() -> new MaintenanceTypeNotFoundException(dto.getMaintenanceTypeId()));
                if (Boolean.FALSE.equals(type.getIsActive())) {
                    throw new IllegalStateException("نوع الصيانة معطّل: " + type.getName());
                }
                record.setMaintenanceType(type);
            }
        }

        if (dto.getMaintenanceDate() != null) record.setMaintenanceDate(dto.getMaintenanceDate());
        if (dto.getPrice() != null) record.setPrice(dto.getPrice());

        record.setNotes(dto.getNotes() == null ? null : dto.getNotes().trim());

        if (dto.getRoomId() == null) {
            record.setRoom(null);
        } else {
            Integer currentRoomId = record.getRoom() != null
                    ? record.getRoom().getRoomId() : null;

            if (!dto.getRoomId().equals(currentRoomId)) {
                Room room = roomRepository.findById(dto.getRoomId())
                        .orElseThrow(() -> new RoomNumberNotFoundException(
                                "الغرفة غير موجودة برقم: " + dto.getRoomId()));
                record.setRoom(room);
            }
        }

        MaintenanceRecord updated = maintenanceRepository.save(record);
        log.info("تم تحديث سجل الصيانة #{}", id);
        return mapToDTO(updated);
    }

    // ═══════════════════════════════════════════════════════════
    //  3. Delete
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional
    public void delete(Integer id) {
        if (!maintenanceRepository.existsById(id)) {
            throw new MaintenanceRecordNotFoundException(id);
        }
        maintenanceRepository.deleteById(id);
        log.info("تم حذف سجل الصيانة #{}", id);
    }

    // ═══════════════════════════════════════════════════════════
    //  4. Get By Id
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public MaintenanceResponseDTO getById(Integer id) {
        return maintenanceRepository.findById(id)
                .map(this::mapToDTO)
                .orElseThrow(() -> new MaintenanceRecordNotFoundException(id));
    }

    // ═══════════════════════════════════════════════════════════
    //  5. List (Paginated)
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public Page<MaintenanceResponseDTO> list(LocalDate from, LocalDate to,
                                             String type, Integer roomId,
                                             Pageable pageable) {
        Specification<MaintenanceRecord> spec =
                MaintenanceSpecification.filter(from, to, type, roomId);
        return maintenanceRepository.findAll(spec, pageable).map(this::mapToDTO);
    }

    // ═══════════════════════════════════════════════════════════
    //  6. Summary
    //
    //  ✅ FIX: thisMonthCost كان بيتجاهل فلتر التاريخ — لو المستخدم
    //         اختار "يناير 2025" كفلتر، totalCost بيتحسب صح، لكن
    //         thisMonthCost كان بيفضل "نوفمبر 2026" (الشهر الحالي).
    //
    //         الآن:
    //         - لو from و to في نفس الشهر → thisMonth = total
    //         - وإلا → thisMonth = الشهر الحالي (سلوك افتراضي)
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public MaintenanceSummaryDTO getSummary(LocalDate from, LocalDate to) {

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();

        if (from.isAfter(to)) {
            throw new MaintenanceDateInvalidException(
                    "تاريخ البداية يجب أن يكون قبل تاريخ النهاية");
        }

        BigDecimal totalCost = nz(maintenanceRepository.sumPriceBetween(from, to));
        long       totalCnt  = maintenanceRepository.countBetween(from, to);

        // ✅ FIX: حساب thisMonthCost بشكل متسق مع الفلتر
        BigDecimal monthCost;
        long monthCnt;

        YearMonth filterFrom = YearMonth.from(from);
        YearMonth filterTo   = YearMonth.from(to);

        if (filterFrom.equals(filterTo)) {
            // الفلتر شهر واحد → thisMonth = نفس الفلتر
            monthCost = totalCost;
            monthCnt  = totalCnt;
        } else {
            // الفلتر متعدد الأشهر → thisMonth = الشهر الحالي (سلوك افتراضي)
            LocalDate firstOfMonth = LocalDate.now().withDayOfMonth(1);
            LocalDate today = LocalDate.now();
            monthCost = nz(maintenanceRepository.sumPriceBetween(firstOfMonth, today));
            monthCnt  = maintenanceRepository.countBetween(firstOfMonth, today);
        }

        List<MonthlyMaintenanceDTO> monthly = buildMonthly(from, to);

        return MaintenanceSummaryDTO.builder()
                .totalCost(totalCost)
                .totalCount(totalCnt)
                .thisMonthCost(monthCost)
                .thisMonthCount(monthCnt)
                .monthly(monthly)
                .build();
    }

    // ═══════════════════════════════════════════════════════════
    //  Validation
    // ═══════════════════════════════════════════════════════════
    private void validateRequest(MaintenanceRequestDTO dto, boolean isCreate) {

        if (isCreate && dto.getMaintenanceTypeId() == null) {
            throw new MaintenanceTypeRequiredException("نوع الصيانة مطلوب");
        }

        if (dto.getPrice() != null && dto.getPrice().compareTo(BigDecimal.ZERO) < 0) {
            throw new MaintenancePriceInvalidException("السعر يجب أن يكون صفراً أو أكبر");
        } else if (isCreate && dto.getPrice() == null) {
            throw new MaintenancePriceInvalidException("السعر مطلوب");
        }

        if (isCreate && dto.getMaintenanceDate() == null) {
            throw new MaintenanceDateInvalidException("التاريخ مطلوب");
        }
        if (dto.getMaintenanceDate() != null
                && dto.getMaintenanceDate().isAfter(LocalDate.now())) {
            throw new MaintenanceDateInvalidException(
                    "لا يمكن تسجيل صيانة بتاريخ مستقبلي");
        }
    }

    // ═══════════════════════════════════════════════════════════
    //  Build Monthly
    // ═══════════════════════════════════════════════════════════
    private List<MonthlyMaintenanceDTO> buildMonthly(LocalDate from, LocalDate to) {

        Map<String, Object[]> map = new TreeMap<>();

        for (Object[] row : maintenanceRepository.sumByMonth(from, to)) {
            int year = ((Number) row[0]).intValue();
            int month = ((Number) row[1]).intValue();
            BigDecimal cost = row[2] == null ? ZERO : new BigDecimal(row[2].toString());
            long count = ((Number) row[3]).longValue();

            String key = String.format(Locale.US, "%04d-%02d", year, month);
            map.put(key, new Object[]{cost, count});
        }

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMMM yyyy", new Locale("ar"));

        return map.entrySet().stream()
                .map(e -> {
                    YearMonth ym = YearMonth.parse(e.getKey());
                    return MonthlyMaintenanceDTO.builder()
                            .month(e.getKey())
                            .monthLabel(ym.atDay(1).format(fmt))
                            .cost((BigDecimal) e.getValue()[0])
                            .count((Long) e.getValue()[1])
                            .build();
                })
                .toList();
    }

    // ═══════════════════════════════════════════════════════════
    //  Mapper
    // ═══════════════════════════════════════════════════════════
    private MaintenanceResponseDTO mapToDTO(MaintenanceRecord m) {

        Integer roomId = null;
        String roomNumber = null;
        String roomClass = null;

        if (m.getRoom() != null) {
            roomId = m.getRoom().getRoomId();
            roomNumber = m.getRoom().getRoomNumber();
            roomClass = m.getRoom().getRoomClass() != null
                    ? m.getRoom().getRoomClass().name() : null;
        }

        Integer typeId = null;
        String typeName = null;

        if (m.getMaintenanceType() != null) {
            typeId = m.getMaintenanceType().getId();
            typeName = m.getMaintenanceType().getName();
        }

        return MaintenanceResponseDTO.builder()
                .id(m.getId())
                .maintenanceTypeId(typeId)
                .maintenanceTypeName(typeName)
                .maintenanceDate(m.getMaintenanceDate())
                .price(m.getPrice())
                .roomId(roomId)
                .roomNumber(roomNumber)
                .roomClass(roomClass)
                .notes(m.getNotes())
                .createdAt(m.getCreatedAt())
                .build();
    }
}