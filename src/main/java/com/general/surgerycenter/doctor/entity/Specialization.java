package com.general.surgerycenter.doctor.entity;

import jakarta.persistence.*;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "specializations")
public class Specialization {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)   // ✅ جديد
    @Setter(AccessLevel.NONE)
    @Column(name = "Specialization_ID")
    private Integer id;

    @Column(name = "Specialization_Name", nullable = false, unique = true, length = 100)
    private String name;

    @Builder.Default   // ✅ جديد
    @Column(name = "Is_Active", nullable = false)
    private Boolean isActive = true;
}