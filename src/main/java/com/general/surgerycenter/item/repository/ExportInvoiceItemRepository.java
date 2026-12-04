package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.ExportInvoiceItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExportInvoiceItemRepository extends JpaRepository<ExportInvoiceItem, Integer>,
        JpaSpecificationExecutor<ExportInvoiceItem> {

    /**
     * كل البنود لفااتورة صرف معينة
     */
    List<ExportInvoiceItem> findByExportInvoiceInvoiceId(Integer invoiceId);

    /**
     * كل البنود لصنف معين (عبر كل الفواتير)
     */
    List<ExportInvoiceItem> findByItemItemId(Integer itemId);

    /**
     * ✅ Hard delete: امسح كل بنود فاتورة صرف معينة (bulk delete).
     * بيستخدم في permanentDeleteInvoice.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM ExportInvoiceItem i WHERE i.exportInvoice.invoiceId = :invoiceId")
    void deleteByExportInvoiceInvoiceId(@Param("invoiceId") Integer invoiceId);
}