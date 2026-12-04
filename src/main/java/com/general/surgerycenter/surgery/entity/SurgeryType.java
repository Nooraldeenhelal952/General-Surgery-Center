package com.general.surgerycenter.surgery.entity;

import com.general.surgerycenter.doctor.entity.Specialization;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "surgery_types")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SurgeryType {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "surgery_type_ID")
    private Integer surgeryTypeId;

    @Column(name = "surgery_type_name", nullable = false)
    private String surgeryTypeName;

    // ✨ إصلاح E: LAZY بدل EAGER — يمنع N+1
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Specialization_ID", nullable = false)
    private Specialization specialization;

    @Builder.Default
    @Column(name = "Is_Active", nullable = false)
    private Boolean isActive = true;
}