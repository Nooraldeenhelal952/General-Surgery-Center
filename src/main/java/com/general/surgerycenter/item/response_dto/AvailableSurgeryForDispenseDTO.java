package com.general.surgerycenter.item.response_dto;

import com.general.surgerycenter.surgery.entity.SurgeryPhase;
import com.general.surgerycenter.surgery.entity.SurgeryStatus;
import lombok.*;

import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AvailableSurgeryForDispenseDTO {

    private Integer surgeryId;
    private LocalDate surgeryDate;
    private SurgeryPhase phase;
    private SurgeryStatus surgeryStatus;

    private Integer patientId;
    private String patientName;

    private Integer doctorId;
    private String doctorName;

    private String surgeryTypeName;
    private String operationRoomNumber;
    private String recoveryRoomNumber;

    // ✨ جديد: هل للعملية فاتورة صرف نشطة؟
    private Boolean hasInvoice;

    // ✨ جديد: معرّف الفاتورة (لو موجودة)
    private Integer invoiceId;

    // ✨ جديد: هل العملية مخفية يدوياً من شاشة الصرف؟
    private Boolean hidden;
}