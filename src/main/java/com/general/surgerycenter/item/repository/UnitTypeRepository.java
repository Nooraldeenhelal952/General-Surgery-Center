package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.UnitType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UnitTypeRepository extends JpaRepository<UnitType, Integer> {
    Optional<UnitType> findByUnitNameIgnoreCase(String unitName);
}