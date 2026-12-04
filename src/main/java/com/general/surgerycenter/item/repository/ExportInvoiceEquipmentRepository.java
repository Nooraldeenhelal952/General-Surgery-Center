package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.ExportInvoiceEquipment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface ExportInvoiceEquipmentRepository extends JpaRepository<ExportInvoiceEquipment, Integer> {

    List<ExportInvoiceEquipment> findByExportInvoiceInvoiceId(Integer invoiceId);

    boolean existsByExportInvoiceInvoiceIdAndEquipmentEquipmentId(
            Integer invoiceId, Integer equipmentId);

    @Query("SELECT COALESCE(SUM(e.totalFee), 0) FROM ExportInvoiceEquipment e " +
            "WHERE (:fromDate IS NULL OR e.exportInvoice.exportDate >= :fromDate) " +
            "AND (:toDate IS NULL OR e.exportInvoice.exportDate <= :toDate)")
    BigDecimal sumEquipmentProfitByCriteria(@Param("fromDate") LocalDate fromDate,
                                            @Param("toDate") LocalDate toDate);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM ExportInvoiceEquipment e WHERE e.exportInvoice.invoiceId = :invoiceId")
    void deleteByExportInvoiceInvoiceId(@Param("invoiceId") Integer invoiceId);
}