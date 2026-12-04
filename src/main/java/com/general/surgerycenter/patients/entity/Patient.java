package com.general.surgerycenter.patients.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.Period;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Setter
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "patients", indexes = {
        @Index(name = "idx_patient_name", columnList = "Patient_Full_Name"),
        @Index(name = "idx_patient_active", columnList = "Is_Active"),
})
public class Patient {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "Patient_ID", updatable = false)
    private Integer patientID;

    @Column(name = "Patient_Full_Name", nullable = false, length = 100)
    private String patientFullName;

    @Column(name = "Patient_Phone", nullable = false, length = 11, unique = true)
    private String patientPhone;

    @Column(name = "Patient_National_ID", nullable = false, length = 14, unique = true)
    private String patientNationalID;

    @Column(name = "Patient_Address", columnDefinition = "TEXT")
    private String patientAddress;

    @Column(name = "Patient_Date_of_Birth", nullable = false)
    private LocalDate patientDateOfBirth;

    @Enumerated(EnumType.STRING)
    @Column(name = "Patient_Gender", nullable = false)
    private Gender patientGender;

    @Enumerated(EnumType.STRING)
    @Column(name = "Blood_Type", length = 10)
    private BloodType bloodType;

    @Enumerated(EnumType.STRING)
    @Column(name = "Marital_Status", length = 20)
    private MaritalStatus maritalStatus;

    @Column(name = "Occupation", length = 100)
    private String occupation;

    @Column(name = "Guardian_Name", length = 100)
    private String guardianName;

    @Column(name = "Guardian_Phone", length = 11)
    private String guardianPhone;

    @Column(name = "Guardian_Relation", length = 50)
    private String guardianRelation;

    @Column(name = "Notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "Registration_Date")
    private LocalDate registrationDate;

    @Column(name = "Is_Active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @OneToMany(
            mappedBy = "patient",
            cascade = CascadeType.ALL,
            orphanRemoval = true,
            fetch = FetchType.LAZY
    )
    @Builder.Default
    private List<PatientEmergencyContact> emergencyContacts = new ArrayList<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(
            name = "patient_allergies",
            joinColumns = @JoinColumn(name = "patient_id")
    )
    @Column(name = "allergy", length = 100)
    @Builder.Default
    private Set<String> allergies = new LinkedHashSet<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(
            name = "patient_chronic_diseases",
            joinColumns = @JoinColumn(name = "patient_id")
    )
    @Column(name = "disease", length = 100)
    @Builder.Default
    private Set<String> chronicDiseases = new LinkedHashSet<>();

    // ✨ إصلاح P10: Optimistic locking
    @Version
    @Column(name = "version", nullable = false)
    @Builder.Default
    private Long version = 0L;

    @Transient
    public Integer getAge() {
        if (patientDateOfBirth == null) return null;
        return Period.between(patientDateOfBirth, LocalDate.now()).getYears();
    }

    @Transient
    public boolean isMinor() {
        Integer age = getAge();
        return age != null && age < 18;
    }

    @PrePersist
    protected void onCreate() {
        if (this.registrationDate == null) {
            this.registrationDate = LocalDate.now();
        }
        // ✨ إصلاح P14: default isActive لو null
        if (this.isActive == null) {
            this.isActive = true;
        }
        if (this.version == null) {
            this.version = 0L;
        }
    }
}