package com.general.surgerycenter.item.specification;

import com.general.surgerycenter.config.LikeEscapeUtil;
import com.general.surgerycenter.item.entity.Item;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public class ItemSpecification {

    public static Specification<Item> filterItems(String name, String typeName, String categoryName, Boolean isActive) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (isActive != null) {
                predicates.add(criteriaBuilder.equal(root.get("isActive"), isActive));
            }

            // ✨ FIX #14: escaping
            if (name != null && !name.trim().isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("itemName")),
                        "%" + LikeEscapeUtil.escape(name.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (categoryName != null && !categoryName.trim().isEmpty()) {
                Join<Object, Object> categoryJoin = root.join("category", jakarta.persistence.criteria.JoinType.LEFT);
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(categoryJoin.get("categoryName")),
                        "%" + LikeEscapeUtil.escape(categoryName.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (typeName != null && !typeName.trim().isEmpty()) {
                Join<Object, Object> typeJoin = root.join("type", jakarta.persistence.criteria.JoinType.LEFT);
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(typeJoin.get("typeName")),
                        "%" + LikeEscapeUtil.escape(typeName.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }
}