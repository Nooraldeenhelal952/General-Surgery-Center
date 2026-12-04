package com.general.surgerycenter.patients.entity;

import jakarta.persistence.*;
import lombok.*;

@Builder
@Setter
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "patient_emergency_contact")
public class PatientEmergencyContact {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "Contact_ID")
    private Integer contactId;

    @Column(name = "Full_Name", nullable = false, length = 100)
    private String fullName;

    @Column(name = "Phone", nullable = false, length = 11)
    private String phone;

    @Column(name = "Address", columnDefinition = "TEXT")
    private String address;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Patient_ID", nullable = false, updatable = false)
    private Patient patient;
}