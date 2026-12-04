package com.general.surgerycenter.doctor.entity;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.general.surgerycenter.patients.entity.Gender;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.NotFound;
import org.hibernate.annotations.NotFoundAction;

import java.time.LocalDate;

@AllArgsConstructor
@NoArgsConstructor
@Getter
@Setter
@Builder
@Entity
@Table(name = "doctors")
public class Doctor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "Doctor_ID")
    private Integer doctorId;

    @Column(name = "Doctor_Full_Name", nullable = false, length = 100)
    private String doctorFullName;

    @Column(name = "Doctor_Phone", nullable = false, length = 11)
    private String doctorPhone;

    @Column(name = "Doctor_National_ID", nullable = false, length = 14)
    private String doctorNationalID;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "Specialization_ID", nullable = false)
    @NotFound(action = NotFoundAction.IGNORE)
    private Specialization specialization;

    @Column(name = "Doctor_Address", columnDefinition = "TEXT")
    private String doctorAddress;

    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd")
    @Column(name = "Doctor_Date_of_Birth", nullable = false)
    private LocalDate doctorDateOfBirth;

    @Enumerated(EnumType.STRING)
    @Column(name = "Work_Status", nullable = false)
    private DoctorWorkStatus workStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "Doctor_Role", nullable = false)
    @Builder.Default
    private DoctorRole doctorRole = DoctorRole.SURGEON;

    @Column(name = "Is_Active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "Doctor_Gender", length = 10)
    private Gender doctorGender;

    @Column(name = "Syndicate_Number", length = 50)
    private String syndicateNumber;

    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd")
    @Column(name = "Hire_Date")
    private LocalDate hireDate;

    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd")
    @Column(name = "License_Expiry_Date")
    private LocalDate licenseExpiryDate;

    @Column(name = "Emergency_Contact_Name", length = 100)
    private String emergencyContactName;

    @Column(name = "Emergency_Contact_Phone", length = 11)
    private String emergencyContactPhone;
}