package com.general.surgerycenter.item.service.customer_service;

import com.general.surgerycenter.item.request_dto.CustomerRequestDTO;
import com.general.surgerycenter.item.response_dto.CustomerResponseDTO;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface CustomerService {

    CustomerResponseDTO create(CustomerRequestDTO dto);

    CustomerResponseDTO getById(Integer id);

    List<CustomerResponseDTO> searchByName(String name);

    List<CustomerResponseDTO> getAll();

    /** @deprecated استخدم findOrCreate(name, phone, nationalId) */
    @Deprecated
    CustomerResponseDTO findOrCreate(String name, String phone);

    CustomerResponseDTO findOrCreate(String name, String phone, String nationalId);

    CustomerResponseDTO update(Integer id, CustomerRequestDTO dto);

    void delete(Integer id);

    // ✅ إصلاح: فلاتر منفصلة
    Page<CustomerResponseDTO> searchPaged(String name, String phone, String nationalId, Pageable pageable);

    List<CustomerResponseDTO> searchLite(String query, Integer limit);
}