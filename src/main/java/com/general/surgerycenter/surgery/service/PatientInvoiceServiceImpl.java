package com.general.surgerycenter.surgery.service;

import com.general.surgerycenter.room.entity.Room;
import com.general.surgerycenter.room.entity.RoomPriceSettings;
import com.general.surgerycenter.room.entity.Roomclass;
import com.general.surgerycenter.room.service.RoomPriceSettingsService;
import com.general.surgerycenter.surgery.dto.PatientInvoiceMapper;
import com.general.surgerycenter.surgery.dto.PatientInvoiceResponseDTO;
import com.general.surgerycenter.surgery.entity.PatientInvoice;
import com.general.surgerycenter.surgery.entity.PatientInvoiceStatus;
import com.general.surgerycenter.surgery.entity.Surgery;
import com.general.surgerycenter.surgery.repository.PatientInvoiceRepository;
import com.general.surgerycenter.surgery.repository.SurgeryRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class PatientInvoiceServiceImpl implements PatientInvoiceService {

    private final PatientInvoiceRepository patientInvoiceRepository;
    private final SurgeryRepository surgeryRepository;
    private final RoomPriceSettingsService roomPriceSettingsService;
    private final PatientInvoiceMapper patientInvoiceMapper;

    @Autowired
    public PatientInvoiceServiceImpl(PatientInvoiceRepository patientInvoiceRepository,
                                     SurgeryRepository surgeryRepository,
                                     RoomPriceSettingsService roomPriceSettingsService,
                                     PatientInvoiceMapper patientInvoiceMapper) {
        this.patientInvoiceRepository = patientInvoiceRepository;
        this.surgeryRepository = surgeryRepository;
        this.roomPriceSettingsService = roomPriceSettingsService;
        this.patientInvoiceMapper = patientInvoiceMapper;
    }

    // ============================================================
    // 1. إنشاء فاتورة لعملية
    // ============================================================
    @Override
    @Transactional
    public PatientInvoiceResponseDTO createInvoiceForSurgery(Integer surgeryId) {

        if (patientInvoiceRepository.existsBySurgerySurgeryIdAndDeletedFalse(surgeryId)) {
            throw new IllegalStateException("توجد فاتورة نشطة بالفعل لهذه العملية");
        }

        Surgery surgery = surgeryRepository.findById(surgeryId)
                .orElseThrow(() -> new IllegalArgumentException("العملية غير موجودة"));

        RoomPriceSettings priceSettings = roomPriceSettingsService.getSettings();
        if (priceSettings == null) {
            throw new IllegalStateException("إعدادات أسعار الغرف غير متوفرة");
        }

        // ✨ إفاقة مباشرة → بدون رسوم غرفة عمليات
        BigDecimal operationRoomFee;
        if (Boolean.TRUE.equals(surgery.getDirectRecovery())) {
            operationRoomFee = BigDecimal.ZERO;
        } else {
            operationRoomFee = Optional.ofNullable(priceSettings.getOperationPrice())
                    .orElse(BigDecimal.ZERO);
        }

        BigDecimal recoveryRoomFee = BigDecimal.ZERO;
        Room recoveryRoom = surgery.getRecoveryRoom();
        if (recoveryRoom != null) {
            if (recoveryRoom.getRoomClass() == Roomclass.INTERNAL_STANDARD) {
                recoveryRoomFee = Optional.ofNullable(priceSettings.getInternalStandardPrice())
                        .orElse(BigDecimal.ZERO);
            } else if (recoveryRoom.getRoomClass() == Roomclass.INTERNAL_VIP) {
                recoveryRoomFee = Optional.ofNullable(priceSettings.getInternalVipPrice())
                        .orElse(BigDecimal.ZERO);
            }
        }

        BigDecimal total = operationRoomFee.add(recoveryRoomFee);

        PatientInvoice invoice = PatientInvoice.builder()
                .surgery(surgery)
                .patient(surgery.getPatient())
                .operationRoomFee(operationRoomFee)
                .recoveryRoomFee(recoveryRoomFee)
                .totalAmount(total)
                .paidAmount(total)
                .remainingAmount(BigDecimal.ZERO)
                .status(PatientInvoiceStatus.Paid)
                .deleted(false)
                .build();

        PatientInvoice saved = patientInvoiceRepository.save(invoice);
        return patientInvoiceMapper.toResponseDTO(saved);
    }

    // ============================================================
    // 2. قراءة
    // ============================================================
    @Override
    @Transactional(readOnly = true)
    public PatientInvoiceResponseDTO getInvoiceBySurgeryId(Integer surgeryId) {
        PatientInvoice invoice = patientInvoiceRepository
                .findFirstBySurgerySurgeryIdAndDeletedFalseOrderByInvoiceIdDesc(surgeryId)
                .orElseThrow(() -> new IllegalArgumentException("لا توجد فاتورة نشطة لهذه العملية"));
        return patientInvoiceMapper.toResponseDTO(invoice);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PatientInvoiceResponseDTO> getAllInvoicesForSurgery(Integer surgeryId) {
        return patientInvoiceRepository.findAllBySurgerySurgeryId(surgeryId)
                .stream()
                .map(patientInvoiceMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    // ============================================================
    // 3. Soft delete
    // ============================================================
    @Override
    @Transactional
    public void softDeleteInvoice(Integer invoiceId) {
        PatientInvoice invoice = patientInvoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new IllegalArgumentException("الفاتورة غير موجودة: " + invoiceId));

        if (Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new IllegalStateException("الفاتورة ملغاة بالفعل");
        }

        invoice.setDeleted(true);
        patientInvoiceRepository.save(invoice);
    }

    // ============================================================
    // 4. Hard delete
    // ============================================================
    @Override
    @Transactional
    public void permanentDeleteInvoice(Integer invoiceId) {
        PatientInvoice invoice = patientInvoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new IllegalArgumentException("الفاتورة غير موجودة: " + invoiceId));

        if (!Boolean.TRUE.equals(invoice.getDeleted())) {
            throw new IllegalStateException("لا يمكن حذف فاتورة نشطة. قم بإلغائها أولاً (soft delete).");
        }

        patientInvoiceRepository.delete(invoice);
    }
}