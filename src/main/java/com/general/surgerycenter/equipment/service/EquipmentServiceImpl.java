package com.general.surgerycenter.equipment.service;

import com.general.surgerycenter.equipment.entity.Equipment;
import com.general.surgerycenter.equipment.entity.EquipmentStatus;
import com.general.surgerycenter.equipment.exception.EquipmentDuplicateNameException;
import com.general.surgerycenter.equipment.exception.EquipmentDuplicateSerialException;
import com.general.surgerycenter.equipment.exception.EquipmentInvalidStatusException;
import com.general.surgerycenter.equipment.exception.EquipmentNotFoundException;
import com.general.surgerycenter.equipment.repository.EquipmentRepository;
import com.general.surgerycenter.equipment.request.EquipmentRequestDTO;
import com.general.surgerycenter.equipment.response.EquipmentResponseDTO;
import com.general.surgerycenter.equipment.specification.EquipmentSpecification;
import com.general.surgerycenter.item.entity.ExportInvoice;
import com.general.surgerycenter.item.entity.ExportInvoiceEquipment;
import com.general.surgerycenter.item.exception.ExportInvoiceNotFoundException;
import com.general.surgerycenter.item.repository.ExportInvoiceEquipmentRepository;
import com.general.surgerycenter.item.repository.ExportInvoiceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class EquipmentServiceImpl implements EquipmentService {

    private final EquipmentRepository equipmentRepository;
    private final ExportInvoiceRepository exportInvoiceRepository;
    private final ExportInvoiceEquipmentRepository exportInvoiceEquipmentRepository;

    @Override
    @Transactional
    public EquipmentResponseDTO createEquipment(EquipmentRequestDTO dto) {
        if (equipmentRepository.existsByEquipmentName(dto.getEquipmentName().trim())) {
            throw new EquipmentDuplicateNameException(dto.getEquipmentName());
        }

        if (dto.getSerialNumber() != null && !dto.getSerialNumber().trim().isEmpty()
                && equipmentRepository.existsBySerialNumber(dto.getSerialNumber().trim())) {
            throw new EquipmentDuplicateSerialException(dto.getSerialNumber());
        }

        Equipment equipment = mapToEntity(dto);

        if (equipment.getStatus() == null) {
            equipment.setStatus(EquipmentStatus.Working);
        }
        if (equipment.getPricePerMinute() == null) {
            equipment.setPricePerMinute(BigDecimal.ZERO);
        }

        Equipment saved = equipmentRepository.save(equipment);
        log.info("تم إضافة جهاز جديد: {}", saved.getEquipmentName());
        return mapToResponseDTO(saved);
    }

    @Override
    @Transactional
    public EquipmentResponseDTO updateEquipment(Integer equipmentId, EquipmentRequestDTO dto) {
        Equipment existing = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> new EquipmentNotFoundException(equipmentId));

        if (dto.getEquipmentName() != null && !dto.getEquipmentName().trim().isEmpty()) {
            String newName = dto.getEquipmentName().trim();
            if (!newName.equals(existing.getEquipmentName())
                    && equipmentRepository.existsByEquipmentNameAndEquipmentIdNot(newName, equipmentId)) {
                throw new EquipmentDuplicateNameException(newName);
            }
            existing.setEquipmentName(newName);
        }

        if (dto.getSerialNumber() != null && !dto.getSerialNumber().trim().isEmpty()) {
            String newSerial = dto.getSerialNumber().trim();
            if (!newSerial.equals(existing.getSerialNumber())
                    && equipmentRepository.existsBySerialNumberAndEquipmentIdNot(newSerial, equipmentId)) {
                throw new EquipmentDuplicateSerialException(newSerial);
            }
            existing.setSerialNumber(newSerial);
        }

        if (dto.getEquipmentType() != null) {
            existing.setEquipmentType(dto.getEquipmentType());
        }
        if (dto.getPurchaseDate() != null) {
            existing.setPurchaseDate(dto.getPurchaseDate());
        }
        if (dto.getStatus() != null) {
            existing.setStatus(dto.getStatus());
        }
        if (dto.getWarrantyExpiry() != null) {
            existing.setWarrantyExpiry(dto.getWarrantyExpiry());
        }
        if (dto.getPricePerMinute() != null) {
            existing.setPricePerMinute(dto.getPricePerMinute());
        }

        Equipment updated = equipmentRepository.save(existing);
        log.info("تم تحديث الجهاز رقم {}", equipmentId);
        return mapToResponseDTO(updated);
    }

    /**
     * ✅ معدّل:
     * - استخدام findByIdForUpdate (pessimistic lock) لمنع race + OptimisticLockException
     * - فحص التكرار داخل نفس الـ transaction بعد القفل
     */
    @Override
    @Transactional
    public void attachEquipmentUsage(Integer invoiceId, Integer equipmentId, Integer minutesUsed) {

        if (minutesUsed == null || minutesUsed <= 0) {
            throw new IllegalArgumentException("عدد الدقائق المستخدمة يجب أن يكون دقيقة واحدة على الأقل");
        }

        // ✨ FIX: pessimistic lock بدل findById (منع concurrent update + optimistic lock)
        ExportInvoice invoice = exportInvoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ExportInvoiceNotFoundException("فاتورة الصرف غير موجودة: " + invoiceId));

        if (Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new IllegalStateException("لا يمكن إضافة معدات لفاتورة ملغاة");
        }

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> new EquipmentNotFoundException(equipmentId));

        if (equipment.getStatus() != EquipmentStatus.Working) {
            throw new EquipmentInvalidStatusException(
                    "لا يمكن استخدام جهاز غير يعمل. الحالة الحالية: " + equipment.getStatus());
        }

        // ✨ FIX: داخل القفل → atomic check-and-insert
        boolean alreadyExists = exportInvoiceEquipmentRepository
                .existsByExportInvoiceInvoiceIdAndEquipmentEquipmentId(invoiceId, equipmentId);
        if (alreadyExists) {
            throw new IllegalStateException(
                    "هذه المعدة مضافة بالفعل لهذه الفاتورة — عدّل عدد الدقائق بدلاً من الإضافة");
        }

        BigDecimal feePerMinute = equipment.getPricePerMinute() != null
                ? equipment.getPricePerMinute() : BigDecimal.ZERO;

        BigDecimal totalFee = feePerMinute.multiply(BigDecimal.valueOf(minutesUsed));

        ExportInvoiceEquipment usage = ExportInvoiceEquipment.builder()
                .exportInvoice(invoice)
                .equipment(equipment)
                .feeSnapshot(feePerMinute)
                .minutesUsed(minutesUsed)
                .totalFee(totalFee)
                .build();
        exportInvoiceEquipmentRepository.save(usage);

        BigDecimal newTotal = invoice.getTotalAmount() != null
                ? invoice.getTotalAmount().add(totalFee)
                : totalFee;
        invoice.setTotalAmount(newTotal);
        exportInvoiceRepository.save(invoice);

        log.info("تم ربط الجهاز [{}] بفاتورة الصرف [{}] — {} دقيقة × {} = {} ج.م",
                equipmentId, invoiceId, minutesUsed, feePerMinute, totalFee);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<EquipmentResponseDTO> searchEquipment(String name, String type, String serialNumber,
                                                      EquipmentStatus status, Pageable pageable) {
        Specification<Equipment> spec = EquipmentSpecification.filterEquipment(name, type, serialNumber, status);
        return equipmentRepository.findAll(spec, pageable)
                .map(this::mapToResponseDTO);
    }

    @Override
    @Transactional(readOnly = true)
    public Equipment getEquipmentById(Integer equipmentId) {
        return equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> new EquipmentNotFoundException(equipmentId));
    }

    @Override
    @Transactional(readOnly = true)
    public EquipmentResponseDTO getEquipmentDTOById(Integer equipmentId) {
        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> new EquipmentNotFoundException(equipmentId));
        return mapToResponseDTO(equipment);
    }

    private Equipment mapToEntity(EquipmentRequestDTO dto) {
        return Equipment.builder()
                .equipmentName(dto.getEquipmentName())
                .equipmentType(dto.getEquipmentType())
                .purchaseDate(dto.getPurchaseDate())
                .serialNumber(dto.getSerialNumber())
                .status(dto.getStatus())
                .warrantyExpiry(dto.getWarrantyExpiry())
                .pricePerMinute(dto.getPricePerMinute())
                .build();
    }

    private EquipmentResponseDTO mapToResponseDTO(Equipment equipment) {
        return EquipmentResponseDTO.builder()
                .equipmentId(equipment.getEquipmentId())
                .equipmentName(equipment.getEquipmentName())
                .equipmentType(equipment.getEquipmentType())
                .purchaseDate(equipment.getPurchaseDate())
                .serialNumber(equipment.getSerialNumber())
                .status(equipment.getStatus())
                .warrantyExpiry(equipment.getWarrantyExpiry())
                .pricePerMinute(equipment.getPricePerMinute())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<EquipmentResponseDTO> searchLite(String query, Integer limit) {
        if (query == null || query.trim().isEmpty()) return List.of();
        int safeLimit = (limit == null || limit <= 0) ? 20 : Math.min(limit, 100);
        return equipmentRepository.searchLite(query.trim(), PageRequest.of(0, safeLimit))
                .stream()
                .map(this::mapToResponseDTO)
                .collect(Collectors.toList());
    }
}