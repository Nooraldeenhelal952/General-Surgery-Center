package com.general.surgerycenter.room.specification;

import com.general.surgerycenter.room.entity.Room;
import com.general.surgerycenter.room.entity.Roomclass;
import com.general.surgerycenter.room.entity.Roomstatus;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;

import java.util.ArrayList;
import java.util.List;

public class RoomSpecification {

    public static Specification<Room> filterRooms(
            String roomNumber,
            Roomclass roomClass,
            Roomstatus roomStatus
    ) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (roomNumber != null && !roomNumber.isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("roomNumber")),
                        "%" + roomNumber.toLowerCase() + "%"
                ));
            }

            if (roomClass != null) {
                predicates.add(criteriaBuilder.equal(root.get("roomClass"), roomClass));
            }

            if (roomStatus != null) {
                predicates.add(criteriaBuilder.equal(root.get("roomStatus"), roomStatus));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }
}