package com.general.surgerycenter.surgery.entity;

import com.general.surgerycenter.patients.entity.Patient;
import com.general.surgerycenter.room.entity.Room;
import com.general.surgerycenter.doctor.entity.Doctor;
import com.general.surgerycenter.user.entity.UserAccount;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "surgeries")
public class Surgery {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "Surgery_ID")
    private Integer surgeryId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Doctor_ID", nullable = false, updatable = false)
    private Doctor doctor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Patient_ID", nullable = false, updatable = false)
    private Patient patient;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Operation_Room_ID", nullable = false)
    private Room operationRoom;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Recovery_Room_ID")
    private Room recoveryRoom;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Surgery_Type_ID", nullable = false)
    private SurgeryType surgeryType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "anesthesia_type_id")
    private SurgeryType anesthesiaType;

    @Column(name = "Surgery_Date", nullable = false)
    private LocalDate surgeryDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "Surgery_Status", nullable = false)
    private SurgeryStatus surgeryStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "Surgery_Phase", nullable = false)
    private SurgeryPhase phase;

    @Column(name = "Cancel_Reason")
    private String cancelReason;

    @Column(name = "Notes")
    private String notes;

    @Builder.Default
    @Column(name = "deleted", nullable = false)
    private Boolean deleted = false;

    // ✨ إخفاء يدوي من شاشة الصرف
    @Builder.Default
    @Column(name = "hidden_from_dispense", nullable = false)
    private Boolean hiddenFromDispense = false;

    // ✨ إفاقة مباشرة بدون إجراء عملية
    @Builder.Default
    @Column(name = "direct_recovery", nullable = false)
    private Boolean directRecovery = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private UserAccount createdBy;

    @Version
    @Column(name = "version", nullable = false)
    @Builder.Default
    private Long version = 0L;
}