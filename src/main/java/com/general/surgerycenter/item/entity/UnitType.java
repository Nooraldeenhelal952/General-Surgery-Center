package com.general.surgerycenter.item.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "unit_type")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UnitType {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "unit_type_id")
    private Integer unitTypeId;

    @Column(name = "unit_name", nullable = false, unique = true)
    private String unitName; // مثال: "أمبول"، "مل"، "زجاجة"، "علبة"
}