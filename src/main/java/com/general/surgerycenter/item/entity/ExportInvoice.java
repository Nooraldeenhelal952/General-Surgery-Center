package com.general.surgerycenter.item.entity;

import com.general.surgerycenter.surgery.entity.Surgery;
import com.general.surgerycenter.user.entity.UserAccount;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.BatchSize;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "export_invoice")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExportInvoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "invoice_id")
    private Integer invoiceId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "surgery_id")
    private Surgery surgery;

    @Enumerated(EnumType.STRING)
    @Column(name = "invoice_type", nullable = false)
    private InvoiceType invoiceType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id")
    private Customer customer;

    @Column(name = "customer_name")
    private String customerName;

    @Column(name = "customer_phone")
    private String customerPhone;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private UserAccount createdBy;

    @Column(name = "export_date", nullable = false)
    private LocalDate exportDate;

    @Column(name = "deleted", nullable = false)
    private Boolean deleted;

    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalAmount;

    @Version
    @Column(name = "version")
    private Long version;

    // ✨ FIX #26: @OrderBy لضمان ترتيب ثابت للبنود في كل requests
    @OneToMany(mappedBy = "exportInvoice", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 50)
    @OrderBy("invoiceItemId ASC")
    @Builder.Default
    private List<ExportInvoiceItem> items = new ArrayList<>();

    @OneToMany(mappedBy = "exportInvoice", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 50)
    @OrderBy("usageId ASC")
    @Builder.Default
    private List<ExportInvoiceEquipment> equipmentUsages = new ArrayList<>();
}