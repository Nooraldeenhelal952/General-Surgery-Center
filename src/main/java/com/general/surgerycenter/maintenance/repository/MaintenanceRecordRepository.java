package com.general.surgerycenter.maintenance.repository;

import com.general.surgerycenter.maintenance.entity.MaintenanceRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface MaintenanceRecordRepository
        extends JpaRepository<MaintenanceRecord, Integer>,
        JpaSpecificationExecutor<MaintenanceRecord> {

    @Query("SELECT COALESCE(SUM(m.price), 0) FROM MaintenanceRecord m " +
            "WHERE m.maintenanceDate BETWEEN :from AND :to")
    BigDecimal sumPriceBetween(@Param("from") LocalDate from,
                               @Param("to") LocalDate to);

    @Query("SELECT COUNT(m) FROM MaintenanceRecord m " +
            "WHERE m.maintenanceDate BETWEEN :from AND :to")
    long countBetween(@Param("from") LocalDate from,
                      @Param("to") LocalDate to);

    @Query("SELECT YEAR(m.maintenanceDate), MONTH(m.maintenanceDate), " +
            "COALESCE(SUM(m.price), 0), COUNT(m) " +
            "FROM MaintenanceRecord m " +
            "WHERE m.maintenanceDate BETWEEN :from AND :to " +
            "GROUP BY YEAR(m.maintenanceDate), MONTH(m.maintenanceDate) " +
            "ORDER BY YEAR(m.maintenanceDate), MONTH(m.maintenanceDate)")
    List<Object[]> sumByMonth(@Param("from") LocalDate from,
                              @Param("to") LocalDate to);

    long countByMaintenanceType_Id(Integer maintenanceTypeId);
}