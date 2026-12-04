package com.general.surgerycenter.surgery.service.impl;

import com.general.surgerycenter.doctor.entity.Specialization;
import com.general.surgerycenter.doctor.repository.SpecializationRepository;
import com.general.surgerycenter.surgery.exceptions.SurgeryTypeDuplicateNameException;
import com.general.surgerycenter.surgery.exceptions.SurgeryTypeInUseException;
import com.general.surgerycenter.surgery.exceptions.SurgeryTypeNotFoundException;
import com.general.surgerycenter.surgery.dto.SurgeryTypeMapper;
import com.general.surgerycenter.surgery.dto.SurgeryTypeRequestDTO;
import com.general.surgerycenter.surgery.dto.SurgeryTypeResponseDTO;
import com.general.surgerycenter.surgery.entity.SurgeryType;
import com.general.surgerycenter.surgery.repository.SurgeryRepository;
import com.general.surgerycenter.surgery.repository.SurgeryTypeRepository;
import com.general.surgerycenter.surgery.service.SurgeryTypeService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class SurgeryTypeServiceImpl implements SurgeryTypeService {

    private final SurgeryTypeRepository surgeryTypeRepository;
    private final SpecializationRepository specializationRepository;
    private final SurgeryRepository surgeryRepository;
    private final SurgeryTypeMapper surgeryTypeMapper;

    @Autowired
    public SurgeryTypeServiceImpl(SurgeryTypeRepository surgeryTypeRepository,
                                  SpecializationRepository specializationRepository,
                                  SurgeryRepository surgeryRepository,
                                  SurgeryTypeMapper surgeryTypeMapper) {
        this.surgeryTypeRepository = surgeryTypeRepository;
        this.specializationRepository = specializationRepository;
        this.surgeryRepository = surgeryRepository;
        this.surgeryTypeMapper = surgeryTypeMapper;
    }

    @Override
    @Transactional
    public SurgeryTypeResponseDTO createSurgeryType(SurgeryTypeRequestDTO dto) {
        Specialization specialization = specializationRepository.findById(dto.getSpecializationId())
                .orElseThrow(() -> new IllegalArgumentException("التخصص غير موجود"));

        if (surgeryTypeRepository.existsBySurgeryTypeNameIgnoreCaseAndSpecialization_Id(
                dto.getSurgeryTypeName(), specialization.getId())) {
            throw new SurgeryTypeDuplicateNameException("يوجد نوع عملية بنفس الاسم لهذا التخصص");
        }

        SurgeryType entity = surgeryTypeMapper.toEntity(dto, specialization);
        SurgeryType saved = surgeryTypeRepository.save(entity);
        return surgeryTypeMapper.toResponseDTO(saved);
    }

    @Override
    @Transactional
    public SurgeryTypeResponseDTO updateSurgeryType(Integer id, SurgeryTypeRequestDTO dto) {
        SurgeryType existing = surgeryTypeRepository.findById(id)
                .orElseThrow(() -> new SurgeryTypeNotFoundException("نوع العملية غير موجود"));

        if (dto.getSurgeryTypeName() != null && !dto.getSurgeryTypeName().isEmpty()) {
            Integer specId = dto.getSpecializationId() != null
                    ? dto.getSpecializationId()
                    : existing.getSpecialization().getId();

            boolean duplicate = surgeryTypeRepository
                    .existsBySurgeryTypeNameIgnoreCaseAndSpecialization_IdAndSurgeryTypeIdNot(
                            dto.getSurgeryTypeName(), specId, id);

            if (duplicate) {
                throw new SurgeryTypeDuplicateNameException("يوجد نوع عملية بنفس الاسم لهذا التخصص");
            }
            existing.setSurgeryTypeName(dto.getSurgeryTypeName());
        }

        if (dto.getSpecializationId() != null) {
            Specialization specialization = specializationRepository.findById(dto.getSpecializationId())
                    .orElseThrow(() -> new IllegalArgumentException("التخصص غير موجود"));
            existing.setSpecialization(specialization);
        }

        if (dto.getIsActive() != null) {
            existing.setIsActive(dto.getIsActive());
        }

        SurgeryType updated = surgeryTypeRepository.save(existing);
        return surgeryTypeMapper.toResponseDTO(updated);
    }

    @Override
    @Transactional
    public void deleteSurgeryType(Integer id) {
        SurgeryType existing = surgeryTypeRepository.findById(id)
                .orElseThrow(() -> new SurgeryTypeNotFoundException("نوع العملية غير موجود"));
        existing.setIsActive(false);
        surgeryTypeRepository.save(existing);
    }

    @Override
    @Transactional
    public void hardDeleteSurgeryType(Integer id) {
        SurgeryType existing = surgeryTypeRepository.findById(id)
                .orElseThrow(() -> new SurgeryTypeNotFoundException("نوع العملية غير موجود"));

        if (surgeryRepository.existsActiveBySurgeryTypeId(id)) {
            throw new SurgeryTypeInUseException(
                    "لا يمكن حذف النوع لوجود عمليات نشطة مرتبطة به. " +
                            "احذف العمليات المرتبطة أولاً.");
        }

        surgeryTypeRepository.delete(existing);
    }

    @Override
    @Transactional
    public SurgeryTypeResponseDTO toggleSurgeryTypeStatus(Integer id) {
        SurgeryType surgeryType = surgeryTypeRepository.findById(id)
                .orElseThrow(() -> new SurgeryTypeNotFoundException("نوع العملية غير موجود"));
        surgeryType.setIsActive(!surgeryType.getIsActive());
        SurgeryType updated = surgeryTypeRepository.save(surgeryType);
        return surgeryTypeMapper.toResponseDTO(updated);
    }

    @Override
    @Transactional(readOnly = true)
    public SurgeryTypeResponseDTO getSurgeryTypeById(Integer id) {
        SurgeryType entity = surgeryTypeRepository.findById(id)
                .orElseThrow(() -> new SurgeryTypeNotFoundException("نوع العملية غير موجود"));
        return surgeryTypeMapper.toResponseDTO(entity);
    }

    @Override
    @Transactional(readOnly = true)
    public List<SurgeryTypeResponseDTO> getAllSurgeryTypes() {
        return surgeryTypeRepository.findAll()
                .stream()
                .map(surgeryTypeMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<SurgeryTypeResponseDTO> getActiveSurgeryTypesBySpecialization(Integer specializationId) {
        return surgeryTypeRepository.findBySpecialization_IdAndIsActiveTrue(specializationId)
                .stream()
                .map(surgeryTypeMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    // ✨ أنواع التخدير
    @Override
    @Transactional(readOnly = true)
    public List<SurgeryTypeResponseDTO> getAnesthesiaTypes() {
        return surgeryTypeRepository.findAllActiveAnesthesiaTypes()
                .stream()
                .map(surgeryTypeMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    // ✨ جديد — أنواع العمليات الجراحية (يستبعد تخصص التخدير)
    @Override
    @Transactional(readOnly = true)
    public List<SurgeryTypeResponseDTO> getSurgicalTypes() {
        return surgeryTypeRepository.findAllActiveSurgicalTypes()
                .stream()
                .map(surgeryTypeMapper::toResponseDTO)
                .collect(Collectors.toList());
    }
}