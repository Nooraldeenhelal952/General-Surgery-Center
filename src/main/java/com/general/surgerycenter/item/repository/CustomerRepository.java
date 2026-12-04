package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.Customer;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CustomerRepository extends JpaRepository<Customer, Integer> {

    Optional<Customer> findByPhone(String phone);

    List<Customer> findAllByPhone(String phone);

    List<Customer> findByNameContainingIgnoreCaseOrderByNameAsc(String name);

    boolean existsByNameIgnoreCase(String name);

    List<Customer> findAllByOrderByNameAsc();

    boolean existsByNationalId(String nationalId);

    boolean existsByNationalIdAndCustomerIdNot(String nationalId, Integer customerId);

    Optional<Customer> findByNationalId(String nationalId);

    Page<Customer> findByNameContainingIgnoreCaseOrderByNameAsc(String name, Pageable pageable);

    // ✅ إصلاح: فلاتر منفصلة بـ AND (بدل q مدمج)
    @Query("""
        SELECT c FROM Customer c
        WHERE (:name IS NULL OR LOWER(c.name) LIKE LOWER(CONCAT('%', :name, '%')))
          AND (:phone IS NULL OR c.phone LIKE CONCAT('%', :phone, '%'))
          AND (:nationalId IS NULL OR c.nationalId LIKE CONCAT('%', :nationalId, '%'))
        ORDER BY c.name
    """)
    Page<Customer> searchPagedFiltered(
            @Param("name") String name,
            @Param("phone") String phone,
            @Param("nationalId") String nationalId,
            Pageable pageable);

    // (اختياري للـ search-lite في الـ autocomplete — بيستخدم q مدمج)
    @Query("""
        SELECT c FROM Customer c
        WHERE LOWER(c.name) LIKE LOWER(CONCAT('%', :query, '%'))
           OR c.phone LIKE CONCAT('%', :query, '%')
           OR c.nationalId LIKE CONCAT('%', :query, '%')
        ORDER BY c.name
    """)
    List<Customer> searchLite(@Param("query") String query, Pageable pageable);
}