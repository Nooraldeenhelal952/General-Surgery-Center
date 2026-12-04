package com.general.surgerycenter.maintenance.service;

import com.general.surgerycenter.maintenance.dto.*;
import com.general.surgerycenter.maintenance.entity.MaintenanceType;
import com.general.surgerycenter.maintenance.exception.*;
import com.general.surgerycenter.maintenance.repository.MaintenanceRecordRepository;
import com.general.surgerycenter.maintenance.repository.MaintenanceTypeRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class MaintenanceTypeServiceImpl implements MaintenanceTypeService {

    private final MaintenanceTypeRepository typeRepository;
    private final MaintenanceRecordRepository recordRepository;

    @Override
    @Transactional
    public MaintenanceTypeResponseDTO create(MaintenanceTypeRequestDTO dto) {
        String name = dto.getName().trim();

        if (typeRepository.existsByNameIgnoreCase(name)) {
            throw new MaintenanceTypeAlreadyExistsException(name);
        }

        MaintenanceType type = MaintenanceType.builder()
                .name(name)
                .isActive(dto.getIsActive() != null ? dto.getIsActive() : true)
                .build();

        MaintenanceType saved = typeRepository.save(type);
        log.info("تم إضافة نوع صيانة جديد: {} (#{})", saved.getName(), saved.getId());
        return mapToDTO(saved);
    }

    @Override
    @Transactional
    public MaintenanceTypeResponseDTO update(Integer id, MaintenanceTypeRequestDTO dto) {
        MaintenanceType type = typeRepository.findById(id)
                .orElseThrow(() -> new MaintenanceTypeNotFoundException(id));

        String newName = dto.getName().trim();

        // ✅ لو الاسم اتغير فعلاً (case-sensitive ومختلف عن القديم)
        if (!newName.equals(type.getName())) {
            if (typeRepository.existsByNameIgnoreCase(newName)) {
                throw new MaintenanceTypeAlreadyExistsException(newName);
            }
            type.setName(newName);
        }

        // ✅ isActive update (اختياري)
        if (dto.getIsActive() != null) {
            type.setIsActive(dto.getIsActive());
            log.info("تم تغيير حالة نوع الصيانة #{} إلى: {}",
                    id, dto.getIsActive() ? "نشط" : "معطّل");
        }

        MaintenanceType updated = typeRepository.save(type);
        log.info("تم تحديث نوع الصيانة #{}", id);
        return mapToDTO(updated);
    }

    @Override
    @Transactional
    public void delete(Integer id) {
        MaintenanceType type = typeRepository.findById(id)
                .orElseThrow(() -> new MaintenanceTypeNotFoundException(id));

        long usageCount = recordRepository.countByMaintenanceType_Id(id);

        // ✅ لو مستخدم: soft-delete (تعطيل) بدل ما نرفض العملية
        if (usageCount > 0) {
            if (Boolean.FALSE.equals(type.getIsActive())) {
                // معطّل بالفعل — رسالة واضحة
                throw new IllegalStateException(
                        "نوع الصيانة معطّل بالفعل ومستخدم في " + usageCount + " سجل");
            }
            type.setIsActive(false);
            typeRepository.save(type);
            log.info("تم تعطيل نوع الصيانة #{} (مستخدم في {} سجل)", id, usageCount);
            return;
        }

        // ✅ مش مستخدم: حذف نهائي
        try {
            typeRepository.delete(type);
            log.info("تم حذف نوع الصيانة #{} نهائياً", id);
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            // ✅ حماية ضد race condition — لو حد أضاف سجل بين الـ count والـ delete
            type.setIsActive(false);
            typeRepository.save(type);
            log.warn("تم تعطيل نوع الصيانة #{} بعد تعارض في الحذف", id);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public MaintenanceTypeResponseDTO getById(Integer id) {
        return typeRepository.findById(id)
                .map(this::mapToDTO)
                .orElseThrow(() -> new MaintenanceTypeNotFoundException(id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<MaintenanceTypeResponseDTO> listAll(boolean onlyActive) {
        List<MaintenanceType> list = onlyActive
                ? typeRepository.findAllByIsActiveTrueOrderByNameAsc()
                : typeRepository.findAllByOrderByNameAsc();
        return list.stream().map(this::mapToDTO).toList();
    }

    private MaintenanceTypeResponseDTO mapToDTO(MaintenanceType t) {
        return MaintenanceTypeResponseDTO.builder()
                .id(t.getId())
                .name(t.getName())
                .isActive(t.getIsActive())
                .createdAt(t.getCreatedAt())
                .build();
    }
}