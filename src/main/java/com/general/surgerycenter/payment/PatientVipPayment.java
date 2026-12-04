package com.general.surgerycenter.payment;

import jakarta.persistence.*;
import lombok.*;
import com.general.surgerycenter.patients.entity.Patient;
import com.general.surgerycenter.surgery.entity.Surgery;
import java.math.BigDecimal;
import java.time.LocalDate;

@Builder
@Getter
@Setter
@Entity
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "patient_vip_payment")
public class PatientVipPayment {
    @Id
    @Setter(AccessLevel.NONE)
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "Payment_ID")
        private Integer Payment_ID;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name ="Surgery_ID",nullable = false ,updatable = false)
        private Surgery surgery;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name ="Patient_ID",nullable = false ,updatable = false)
        private Patient patient;
    @Column(name = "Amount",nullable = false)
        private BigDecimal amount;
    @Column(name = "Payment_Date",nullable = false)
        private LocalDate paymentDate;
    @Enumerated(EnumType.STRING)
    @Column(name = "Payment_Method", nullable = false, columnDefinition = "enum('Cash','Visa','Instapay','Wallet')")
        private PaymentMethod paymentMethod;
}