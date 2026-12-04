package com.general.surgerycenter.equipment.specification;

import com.general.surgerycenter.config.LikeEscapeUtil;
import com.general.surgerycenter.equipment.entity.Equipment;
import com.general.surgerycenter.equipment.entity.EquipmentStatus;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;

import java.util.ArrayList;
import java.util.List;

public class EquipmentSpecification {

    public static Specification<Equipment> filterEquipment(
            String name,
            String type,
            String serialNumber,
            EquipmentStatus status
    ) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (name != null && !name.trim().isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("equipmentName")),
                        "%" + LikeEscapeUtil.escape(name.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (type != null && !type.trim().isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("equipmentType")),
                        "%" + LikeEscapeUtil.escape(type.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (serialNumber != null && !serialNumber.trim().isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("serialNumber")),
                        "%" + LikeEscapeUtil.escape(serialNumber.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (status != null) {
                predicates.add(criteriaBuilder.equal(root.get("status"), status));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }
}