package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.PurchaseInvoiceItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PurchaseInvoiceItemRepository extends JpaRepository<PurchaseInvoiceItem, Integer> {

    List<PurchaseInvoiceItem> findByPurchaseInvoicePurchaseId(Integer purchaseId);

    /**
     * ✨ جديد: bulk delete لكل بنود فاتورة شراء — يستخدم في updateInvoice
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM PurchaseInvoiceItem pi WHERE pi.purchaseInvoice.purchaseId = :purchaseId")
    void deleteByPurchaseInvoicePurchaseId(@Param("purchaseId") Integer purchaseId);
}