package com.general.surgerycenter.item.service.customer_service;

import com.general.surgerycenter.config.LikeEscapeUtil;
import com.general.surgerycenter.item.entity.Customer;
import com.general.surgerycenter.item.exception.ResourceNotFoundException;
import com.general.surgerycenter.item.repository.CustomerRepository;
import com.general.surgerycenter.item.repository.ExportInvoiceRepository;
import com.general.surgerycenter.item.request_dto.CustomerRequestDTO;
import com.general.surgerycenter.item.response_dto.CustomerResponseDTO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.Page;

import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class CustomerServiceImpl implements CustomerService {

    private static final Pattern PHONE_PATTERN       = Pattern.compile("^01[0-9]{9}$");
    private static final Pattern NATIONAL_ID_PATTERN = Pattern.compile("^[0-9]{14}$");

    private final CustomerRepository customerRepository;
    private final ExportInvoiceRepository exportInvoiceRepository;

    private String trimToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private void validatePhone(String phone) {
        if (phone != null && !PHONE_PATTERN.matcher(phone).matches()) {
            throw new IllegalArgumentException(
                    "رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقم بالظبط");
        }
    }

    private void validateNationalId(String nationalId) {
        if (nationalId != null && !NATIONAL_ID_PATTERN.matcher(nationalId).matches()) {
            throw new IllegalArgumentException(
                    "الرقم القومي يجب أن يتكون من 14 رقم بالظبط");
        }
    }

    @Override
    @Transactional
    public CustomerResponseDTO create(CustomerRequestDTO dto) {
        if (dto.getName() == null || dto.getName().trim().isEmpty()) {
            throw new IllegalArgumentException("اسم العميل مطلوب");
        }

        String cleanPhone      = trimToNull(dto.getPhone());
        String cleanNationalId = trimToNull(dto.getNationalId());

        validatePhone(cleanPhone);
        validateNationalId(cleanNationalId);

        if (cleanNationalId != null && customerRepository.existsByNationalId(cleanNationalId)) {
            throw new IllegalStateException(
                    "الرقم القومي (" + cleanNationalId + ") مسجّل بالفعل لعميل آخر");
        }

        Customer customer = Customer.builder()
                .name(dto.getName().trim())
                .phone(cleanPhone)
                .nationalId(cleanNationalId)
                .address(trimToNull(dto.getAddress()))
                .notes(trimToNull(dto.getNotes()))
                .build();

        try {
            Customer saved = customerRepository.save(customer);
            log.info("تم إنشاء عميل جديد: {} (ID: {})", saved.getName(), saved.getCustomerId());
            return mapToDTO(saved);
        } catch (DataIntegrityViolationException e) {
            log.warn("محاولة إضافة عميل مكرر (nationalId={}): {}", cleanNationalId, e.getMessage());
            throw new IllegalStateException(
                    "الرقم القومي (" + cleanNationalId + ") مسجّل بالفعل لعميل آخر. " +
                            "قد يكون تم إضافته للتو من قِبل مستخدم آخر.");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public CustomerResponseDTO getById(Integer id) {
        Customer c = customerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("العميل غير موجود: " + id));
        return mapToDTO(c);
    }

    // ✨ FIX #14: LIKE escaping
    @Override
    @Transactional(readOnly = true)
    public List<CustomerResponseDTO> searchByName(String name) {
        String escaped = LikeEscapeUtil.trimAndEscape(name);
        if (escaped == null) {
            return getAll();
        }
        return customerRepository.findByNameContainingIgnoreCaseOrderByNameAsc(escaped)
                .stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<CustomerResponseDTO> getAll() {
        return customerRepository.findAllByOrderByNameAsc()
                .stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Deprecated
    @Transactional
    public CustomerResponseDTO findOrCreate(String name, String phone) {
        return findOrCreate(name, phone, null);
    }

    @Override
    @Transactional
    public CustomerResponseDTO findOrCreate(String name, String phone, String nationalId) {
        if (name == null || name.trim().isEmpty()) {
            return null;
        }

        String cleanName       = name.trim();
        String cleanPhone      = trimToNull(phone);
        String cleanNationalId = trimToNull(nationalId);

        if (cleanNationalId != null) {
            Optional<Customer> byNatId = customerRepository.findByNationalId(cleanNationalId);
            if (byNatId.isPresent()) {
                Customer c = byNatId.get();
                if (!c.getName().equalsIgnoreCase(cleanName)) {
                    throw new IllegalStateException(
                            "الرقم القومي " + cleanNationalId + " مسجّل باسم \"" + c.getName() +
                                    "\" — تأكد إنك تقصد نفس العميل.");
                }
                return mapToDTO(c);
            }
        }

        if (cleanPhone != null) {
            List<Customer> byPhone = customerRepository.findAllByPhone(cleanPhone);
            if (!byPhone.isEmpty()) {
                Customer c = byPhone.get(0);
                if (!c.getName().equalsIgnoreCase(cleanName)) {
                    throw new IllegalStateException(
                            "رقم الهاتف " + cleanPhone + " مسجّل باسم \"" + c.getName() +
                                    "\" — تأكد إنك تقصد نفس العميل، أو استخدم رقماً مختلفاً.");
                }
                if (cleanNationalId != null && c.getNationalId() == null) {
                    c.setNationalId(cleanNationalId);
                    customerRepository.save(c);
                    log.info("تم إضافة الرقم القومي للعميل الموجود: {} (ID: {})",
                            c.getName(), c.getCustomerId());
                }
                return mapToDTO(c);
            }
        }

        Optional<Customer> byName = customerRepository
                .findByNameContainingIgnoreCaseOrderByNameAsc(cleanName)
                .stream()
                .filter(c -> c.getName().equalsIgnoreCase(cleanName))
                .findFirst();

        if (byName.isPresent()) {
            return mapToDTO(byName.get());
        }

        CustomerRequestDTO createDto = CustomerRequestDTO.builder()
                .name(cleanName)
                .phone(cleanPhone)
                .nationalId(cleanNationalId)
                .build();
        return create(createDto);
    }

    @Override
    @Transactional
    public CustomerResponseDTO update(Integer id, CustomerRequestDTO dto) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("العميل غير موجود: " + id));

        if (dto.getName() == null || dto.getName().trim().isEmpty()) {
            throw new IllegalArgumentException("اسم العميل مطلوب");
        }

        String cleanPhone      = trimToNull(dto.getPhone());
        String cleanNationalId = trimToNull(dto.getNationalId());

        validatePhone(cleanPhone);
        validateNationalId(cleanNationalId);

        if (cleanNationalId != null &&
                customerRepository.existsByNationalIdAndCustomerIdNot(cleanNationalId, id)) {
            throw new IllegalStateException(
                    "الرقم القومي (" + cleanNationalId + ") مسجّل بالفعل لعميل آخر");
        }

        customer.setName(dto.getName().trim());
        customer.setPhone(cleanPhone);
        customer.setNationalId(cleanNationalId);
        customer.setAddress(trimToNull(dto.getAddress()));
        customer.setNotes(trimToNull(dto.getNotes()));

        try {
            Customer saved = customerRepository.save(customer);
            log.info("تم تعديل العميل: {} (ID: {})", saved.getName(), saved.getCustomerId());
            return mapToDTO(saved);
        } catch (DataIntegrityViolationException e) {
            throw new IllegalStateException(
                    "الرقم القومي (" + cleanNationalId + ") مسجّل بالفعل لعميل آخر.");
        }
    }

    private CustomerResponseDTO mapToDTO(Customer c) {
        return CustomerResponseDTO.builder()
                .customerId(c.getCustomerId())
                .name(c.getName())
                .phone(c.getPhone())
                .nationalId(c.getNationalId())
                .address(c.getAddress())
                .notes(c.getNotes())
                .createdAt(c.getCreatedAt())
                .build();
    }

    // ✨ FIX #14: LIKE escaping في searchPaged
    @Override
    @Transactional(readOnly = true)
    public Page<CustomerResponseDTO> searchPaged(String name, String phone, String nationalId, Pageable pageable) {
        String cleanName = LikeEscapeUtil.trimAndEscape(name);
        String cleanPhone = LikeEscapeUtil.trimAndEscape(phone);
        String cleanNationalId = LikeEscapeUtil.trimAndEscape(nationalId);

        Page<Customer> page;
        if (cleanName == null && cleanPhone == null && cleanNationalId == null) {
            page = customerRepository.findAll(pageable);
        } else {
            page = customerRepository.searchPagedFiltered(
                    cleanName, cleanPhone, cleanNationalId, pageable);
        }
        return page.map(this::mapToDTO);
    }

    // ✨ FIX #14: LIKE escaping في searchLite
    @Override
    @Transactional(readOnly = true)
    public List<CustomerResponseDTO> searchLite(String query, Integer limit) {
        String escaped = LikeEscapeUtil.trimAndEscape(query);
        if (escaped == null) return List.of();
        int safeLimit = (limit == null || limit <= 0) ? 20 : Math.min(limit, 100);
        return customerRepository.searchLite(escaped, PageRequest.of(0, safeLimit))
                .stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    // ═══════════════════════════════════════════════════════════════════
    // ✨ DELETE — رفض الحذف لو عنده أي فواتير (نشطة أو ملغاة)
    // ═══════════════════════════════════════════════════════════════════
    @Override
    @Transactional
    public void delete(Integer id) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("العميل غير موجود: " + id));

        long totalInvoices = exportInvoiceRepository.countAllByCustomerId(id);

        if (totalInvoices > 0) {
            long activeCount  = exportInvoiceRepository.countFreeSaleInvoicesByCustomerId(id);
            long deletedCount = exportInvoiceRepository.countDeletedByCustomerId(id);

            throw new IllegalStateException(String.format(
                    "لا يمكن حذف العميل \"%s\" — لديه %d فاتورة (نشطة: %d، ملغاة: %d). " +
                            "قم بحذف الفواتير نهائياً أولاً من صفحة الصادر.",
                    customer.getName(), totalInvoices, activeCount, deletedCount));
        }

        customerRepository.deleteById(id);
        log.info("تم حذف العميل (ID: {}) — الاسم: {}", id, customer.getName());
    }
}