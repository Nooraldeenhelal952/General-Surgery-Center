package com.general.surgerycenter.item.entity;
//***********************************************
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "purchase_invoice_item")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PurchaseInvoiceItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "purchase_item_id")
    private Integer purchaseItemId;

    @Column(name = "batch_number", nullable = false)
    private String batchNumber;

    @Column(name = "expiry_date", nullable = false)
    private LocalDate expiryDate; // = purchaseDate + item.shelfLifeValue (يتحسب في الـ Service)

    @Column(name = "quantity", nullable = false)
    private BigDecimal quantity; // كانت Integer

    @Column(name = "subtotal", nullable = false)
    private BigDecimal subtotal;

    @Column(name = "unit_purchase_price", nullable = false)
    private BigDecimal unitPurchasePrice;

    @Column(name = "min_sale_price", nullable = false) // جديد
    private BigDecimal minSalePrice;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "item_id", nullable = false)
    @JsonIgnore
    private Item item;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "purchase_id", nullable = false)
    @JsonIgnore
    private PurchaseInvoice purchaseInvoice;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "batch_id")
    @JsonIgnore
    private ItemBatch batch; // الـ batch اللي اتولد من السطر ده
}