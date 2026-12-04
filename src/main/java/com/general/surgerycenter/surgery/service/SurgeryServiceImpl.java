package com.general.surgerycenter.surgery.service;

import com.general.surgerycenter.config.SecurityUtils;
import com.general.surgerycenter.doctor.entity.Doctor;
import com.general.surgerycenter.doctor.entity.DoctorRole;
import com.general.surgerycenter.doctor.entity.DoctorWorkStatus;
import com.general.surgerycenter.doctor.service.DoctorService;
import com.general.surgerycenter.item.service.export_invoice_service.ExportInvoiceService;
import com.general.surgerycenter.patients.entity.Patient;
import com.general.surgerycenter.patients.repository.PatientRepository;
import com.general.surgerycenter.room.entity.Room;
import com.general.surgerycenter.room.entity.Roomclass;
import com.general.surgerycenter.room.entity.Roomstatus;
import com.general.surgerycenter.room.service.RoomService;
import com.general.surgerycenter.surgery.dto.*;
import com.general.surgerycenter.surgery.entity.*;
import com.general.surgerycenter.surgery.exceptions.*;
import com.general.surgerycenter.surgery.repository.*;
import com.general.surgerycenter.surgery.specification.SurgerySpecification;
import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.repository.StaffRepository;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
public class SurgeryServiceImpl implements SurgeryService {

    private final SurgeryRepository surgeryRepository;
    private final SurgeryStaffRepository surgeryStaffRepository;
    private final SurgeryTypeRepository surgeryTypeRepository;
    private final PatientInvoiceRepository patientInvoiceRepository;
    private final DoctorService doctorService;
    private final RoomService roomService;
    private final PatientRepository patientRepository;
    private final StaffRepository staffRepository;
    private final SurgeryMapper surgeryMapper;
    private final PatientInvoiceService patientInvoiceService;
    private final SecurityUtils securityUtils;
    private final UserAccountRepository userAccountRepository;
    private final ExportInvoiceService exportInvoiceService;

    @Autowired
    public SurgeryServiceImpl(SurgeryRepository surgeryRepository,
                              SurgeryStaffRepository surgeryStaffRepository,
                              SurgeryTypeRepository surgeryTypeRepository,
                              PatientInvoiceRepository patientInvoiceRepository,
                              DoctorService doctorService,
                              RoomService roomService,
                              PatientRepository patientRepository,
                              StaffRepository staffRepository,
                              SurgeryMapper surgeryMapper,
                              PatientInvoiceService patientInvoiceService,
                              SecurityUtils securityUtils,
                              UserAccountRepository userAccountRepository,
                              ExportInvoiceService exportInvoiceService) {
        this.surgeryRepository = surgeryRepository;
        this.surgeryStaffRepository = surgeryStaffRepository;
        this.surgeryTypeRepository = surgeryTypeRepository;
        this.patientInvoiceRepository = patientInvoiceRepository;
        this.doctorService = doctorService;
        this.roomService = roomService;
        this.patientRepository = patientRepository;
        this.staffRepository = staffRepository;
        this.surgeryMapper = surgeryMapper;
        this.patientInvoiceService = patientInvoiceService;
        this.securityUtils = securityUtils;
        this.userAccountRepository = userAccountRepository;
        this.exportInvoiceService = exportInvoiceService;
    }

    // ============================================================
    // إنشاء عملية (SCHEDULED)
    // ✨ سياسة الجدولة (الجديدة):
    //    - الدكتور: يُسمح بأكثر من عملية في نفس اليوم
    //    - الغرفة:  يُسمح بأكثر من عملية في نفس اليوم
    //    الحماية من التنفيذ المتزامن في startSurgery:
    //      • الدكتور عبر workStatus == BUSY
    //      • الغرفة  عبر roomStatus != Available
    //    طبقة أمان إضافية في الداتابيز:
    //      • uk_phase_two_per_doctor_date
    //      • uk_phase_two_per_room_date
    // ============================================================
    @Override
    @Transactional
    public SurgeryResponseDTO createSurgery(SurgeryRequestDTO dto) {

        if (dto.getSurgeryDate().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("لا يمكن جدولة عملية في تاريخ سابق");
        }

        Doctor doctor = doctorService.getDoctorById(dto.getDoctorId());

        if (doctor.getDoctorRole() != DoctorRole.SURGEON) {
            throw new IllegalArgumentException("الطبيب المحدد ليس جراحًا");
        }
        if (Boolean.FALSE.equals(doctor.getIsActive())) {
            throw new IllegalArgumentException("الطبيب غير مفعّل");
        }
        // ✨ حذفنا: فحص isDoctorBusyOnDate — يُسمح بأكثر من عملية لنفس الدكتور

        Room operationRoom = roomService.getRoomById(dto.getOperationRoomId());
        if (operationRoom.getRoomClass() != Roomclass.OPERATION) {
            throw new IllegalArgumentException("الغرفة المحددة ليست غرفة عمليات");
        }
        // ✨ حذفنا: فحص isRoomBusyOnDate — يُسمح بأكثر من عملية في نفس الغرفة

        Patient patient = patientRepository.findById(dto.getPatientId())
                .orElseThrow(() -> new IllegalArgumentException("المريض غير موجود"));
        if (!Boolean.TRUE.equals(patient.getIsActive())) {
            throw new IllegalArgumentException("لا يمكن إنشاء عملية لمريض غير مفعّل");
        }

        SurgeryType surgeryType = surgeryTypeRepository.findById(dto.getSurgeryTypeId())
                .orElseThrow(() -> new IllegalArgumentException("نوع العملية غير موجود"));
        if (!Boolean.TRUE.equals(surgeryType.getIsActive())) {
            throw new IllegalArgumentException("نوع العملية غير مفعّل");
        }

        // ✅ حماية: منع اختيار نوع تخدير كنوع عملية جراحية
        if (surgeryType.getSpecialization() != null
                && "تخدير".equals(surgeryType.getSpecialization().getName())) {
            throw new IllegalArgumentException(
                    "لا يمكن اختيار نوع تخدير كنوع عملية جراحية: "
                            + surgeryType.getSurgeryTypeName());
        }

        // ✨ Validation دفاعي: تطابق تخصص الطبيب مع تخصص نوع العملية
        if (doctor.getSpecialization() != null
                && surgeryType.getSpecialization() != null
                && !doctor.getSpecialization().getId()
                .equals(surgeryType.getSpecialization().getId())) {
            throw new IllegalArgumentException(
                    "نوع العملية \"" + surgeryType.getSurgeryTypeName() + "\" "
                            + "لا يتوافق مع تخصص الطبيب \""
                            + doctor.getSpecialization().getName() + "\""
            );
        }

        Integer currentUserId = securityUtils.getCurrentUserId();
        UserAccount creator = userAccountRepository.findById(currentUserId)
                .orElseThrow(() -> new IllegalArgumentException("المستخدم الحالي غير موجود"));

        Surgery surgery = Surgery.builder()
                .doctor(doctor)
                .patient(patient)
                .operationRoom(operationRoom)
                .surgeryType(surgeryType)
                .surgeryDate(dto.getSurgeryDate())
                .surgeryStatus(SurgeryStatus.SCHEDULED)
                .phase(SurgeryPhase.PHASE_ONE)
                .notes(dto.getNotes())
                .createdBy(creator)
                .build();

        Surgery saved = surgeryRepository.save(surgery);
        return surgeryMapper.toResponseDTO(saved);
    }

    // ============================================================
    // بدء العملية (PHASE_ONE → PHASE_TWO)
    // ✨ هنا الحماية الحقيقية من التنفيذ المتزامن
    // ✨ Self-healing: تعتمد على الجداول الحقيقية (surgeries) بدل
    //    الـ cached state (doctors.work_status / rooms.room_status)
    //    عشان تصلّح أي stale data تلقائيًا.
    // ============================================================
    @Override
    @Transactional
    public SurgeryResponseDTO startSurgery(Integer surgeryId) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (surgery.getPhase() != SurgeryPhase.PHASE_ONE) {
            throw new SurgeryInvalidPhaseException("العملية ليست في المرحلة الأولى");
        }
        if (surgery.getSurgeryStatus() == SurgeryStatus.CANCELLED) {
            throw new SurgeryCancellationNotAllowedException("لا يمكن بدء عملية ملغاة");
        }
        if (surgery.getSurgeryStatus() == SurgeryStatus.COMPLETED) {
            throw new SurgeryAlreadyCompletedException("العملية مكتملة بالفعل");
        }

        Doctor doctor = surgery.getDoctor();

        if (doctor.getDoctorRole() != DoctorRole.SURGEON) {
            throw new IllegalArgumentException(
                    "لا يمكن بدء العملية — الطبيب المرتبط ليس جراحًا: "
                            + doctor.getDoctorFullName()
                            + " (دوره: " + doctor.getDoctorRole() + ")");
        }

        // ✨ التحقق الحقيقي: هل عنده عملية فعلًا في PHASE_TWO (غير محذوفة)؟
        boolean doctorActuallyBusy = surgeryRepository
                .existsByDoctorDoctorIdAndPhaseAndDeletedFalse(
                        doctor.getDoctorId(), SurgeryPhase.PHASE_TWO);

        if (doctorActuallyBusy) {
            throw new SurgeryDoctorBusyException(
                    "الطبيب مشغول بعملية أخرى — لا يمكن بدء العملية قبل تحرير الطبيب");
        }

        // ✨ Self-heal: BUSY لكن مفيش عملية شغّالة → الحالة stale، صلّحها
        if (doctor.getWorkStatus() == DoctorWorkStatus.BUSY) {
            log.warn("Doctor #{} status was BUSY but has no active PHASE_TWO surgery — auto-healing to AVAILABLE",
                    doctor.getDoctorId());
            doctorService.updateWorkStatus(doctor.getDoctorId(), DoctorWorkStatus.AVAILABLE);
            doctor.setWorkStatus(DoctorWorkStatus.AVAILABLE);
        }

        Room operationRoom = surgery.getOperationRoom();
        if (operationRoom != null) {
            // ✨ التحقق الحقيقي: هل الغرفة فيها عملية فعلًا في PHASE_TWO (غير محذوفة)؟
            boolean roomActuallyBusy = surgeryRepository
                    .existsByOperationRoomRoomIdAndPhaseAndDeletedFalse(
                            operationRoom.getRoomId(), SurgeryPhase.PHASE_TWO);

            if (roomActuallyBusy) {
                throw new SurgeryOperationRoomNotAvailableException(
                        "غرفة العمليات مشغولة بعملية أخرى — لا يمكن بدء العملية");
            }

            // ✨ Self-heal: الحالة مش Available لكن مفيش عملية شغّالة → صلّحها
            if (operationRoom.getRoomStatus() != Roomstatus.Available) {
                log.warn("Room #{} status was {} but has no active PHASE_TWO surgery — auto-healing to Available",
                        operationRoom.getRoomId(), operationRoom.getRoomStatus());
                operationRoom.setRoomStatus(Roomstatus.Available);
                roomService.updateRoom(operationRoom.getRoomId(), operationRoom);
            }

            operationRoom.setRoomStatus(Roomstatus.Occupied);
            roomService.updateRoom(operationRoom.getRoomId(), operationRoom);
        }

        doctorService.updateWorkStatus(doctor.getDoctorId(), DoctorWorkStatus.BUSY);

        surgery.setSurgeryStatus(SurgeryStatus.IN_PROGRESS);
        surgery.setPhase(SurgeryPhase.PHASE_TWO);

        try {
            // ✨ saveAndFlush عشان الـ DB constraint (uk_phase_two_per_room_date/doctor_date)
            //    يترفع هنا جوه الـ try/catch بدل نهاية الـ transaction
            return surgeryMapper.toResponseDTO(surgeryRepository.saveAndFlush(surgery));
        } catch (DataIntegrityViolationException e) {
            // race condition: حد تاني سبقنا في نفس الغرفة/الدكتور في نفس اللحظة
            log.warn("تعارض في البدء المتزامن للعملية #{} — {}", surgeryId, e.getMessage());
            throw new SurgeryDoctorBusyException(
                    "تعارض في البدء — تم بدء عملية أخرى لنفس الطبيب أو الغرفة في نفس اللحظة. أعد المحاولة.");
        }
    }

    // ============================================================
    // انتهاء الجراحة (PHASE_TWO → PHASE_THREE)
    // ============================================================
    @Override
    @Transactional
    public SurgeryResponseDTO finishSurgery(Integer surgeryId, Integer recoveryRoomId,
                                            SurgeryStaffListRequestDTO request) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (surgery.getPhase() != SurgeryPhase.PHASE_TWO) {
            throw new SurgeryInvalidPhaseException("العملية ليست في المرحلة الثانية");
        }

        List<SurgeryStaffRequestDTO> staffList = request.getStaffList();
        Integer anesthesiaTypeId = request.getAnesthesiaTypeId();

        if (staffList == null || staffList.isEmpty()) {
            throw new IllegalArgumentException("يجب تسجيل فرد واحد على الأقل من طاقم العمليات");
        }

        for (SurgeryStaffRequestDTO dto : staffList) {
            validateSurgeryTeamMember(dto);
        }

        Set<Integer> seenStaffIds = new HashSet<>();
        Set<Integer> seenDoctorIds = new HashSet<>();
        for (SurgeryStaffRequestDTO dto : staffList) {
            if (dto.getStaffId() != null && !seenStaffIds.add(dto.getStaffId())) {
                throw new IllegalArgumentException(
                        "الموظف رقم " + dto.getStaffId() + " مكرر في قائمة الطاقم");
            }
            if (dto.getDoctorId() != null && !seenDoctorIds.add(dto.getDoctorId())) {
                throw new IllegalArgumentException(
                        "الطبيب رقم " + dto.getDoctorId() + " مكرر في قائمة الطاقم");
            }
        }

        boolean hasAnesthesiologist = staffList.stream()
                .anyMatch(s -> s.getRole() == Roleinsurgery.ANESTHESIA_DOCTOR);

        SurgeryType anesthesiaType = null;
        if (hasAnesthesiologist) {
            if (anesthesiaTypeId == null) {
                throw new IllegalArgumentException(
                        "يجب تحديد نوع التخدير عند تعيين طبيب تخدير");
            }
            anesthesiaType = surgeryTypeRepository.findById(anesthesiaTypeId)
                    .orElseThrow(() -> new IllegalArgumentException(
                            "نوع التخدير غير موجود: " + anesthesiaTypeId));

            if (anesthesiaType.getSpecialization() == null
                    || !"تخدير".equals(anesthesiaType.getSpecialization().getName())) {
                throw new IllegalArgumentException(
                        "النوع المحدد ليس من تخصص التخدير: " + anesthesiaType.getSurgeryTypeName());
            }
            if (!Boolean.TRUE.equals(anesthesiaType.getIsActive())) {
                throw new IllegalArgumentException(
                        "نوع التخدير غير مفعّل: " + anesthesiaType.getSurgeryTypeName());
            }
        } else if (anesthesiaTypeId != null) {
            throw new IllegalArgumentException(
                    "لا يمكن تحديد نوع تخدير بدون تعيين طبيب تخدير");
        }

        for (SurgeryStaffRequestDTO dto : staffList) {
            Roleinsurgery role = dto.getRole();

            if (role == Roleinsurgery.ANESTHESIA_DOCTOR) {
                Doctor doc = doctorService.getDoctorById(dto.getDoctorId());

                if (doc.getDoctorRole() != DoctorRole.ANESTHESIOLOGIST) {
                    throw new IllegalArgumentException(
                            "الطبيب المحدد ليس طبيب تخدير: " + doc.getDoctorFullName());
                }
                if (Boolean.FALSE.equals(doc.getIsActive())) {
                    throw new IllegalArgumentException(
                            "طبيب التخدير غير مفعّل: " + doc.getDoctorFullName());
                }

                SurgeryStaff ss = SurgeryStaff.builder()
                        .surgery(surgery)
                        .doctor(doc)
                        .role(role)
                        .build();
                surgeryStaffRepository.save(ss);

                if (doc.getWorkStatus() != DoctorWorkStatus.BUSY) {
                    doctorService.updateWorkStatus(doc.getDoctorId(), DoctorWorkStatus.BUSY);
                }

                log.info("تم إضافة طبيب التخدير [{}] لطاقم العملية [{}] — حالته BUSY",
                        doc.getDoctorFullName(), surgeryId);

            } else {
                Staff staff = staffRepository.findById(dto.getStaffId())
                        .orElseThrow(() -> new IllegalArgumentException(
                                "الموظف غير موجود: " + dto.getStaffId()));

                SurgeryStaff ss = SurgeryStaff.builder()
                        .surgery(surgery)
                        .staff(staff)
                        .role(role)
                        .build();
                surgeryStaffRepository.save(ss);
            }
        }

        Room recoveryRoom = roomService.getRoomById(recoveryRoomId);
        if (recoveryRoom.getRoomStatus() != Roomstatus.Available
                || (recoveryRoom.getRoomClass() != Roomclass.INTERNAL_STANDARD
                && recoveryRoom.getRoomClass() != Roomclass.INTERNAL_VIP)) {
            throw new SurgeryOperationRoomNotAvailableException("غرفة الإفاقة غير متاحة");
        }
        recoveryRoom.setRoomStatus(Roomstatus.Occupied);
        roomService.updateRoom(recoveryRoomId, recoveryRoom);

        Room operationRoom = surgery.getOperationRoom();
        if (operationRoom != null && operationRoom.getRoomStatus() == Roomstatus.Occupied) {
            operationRoom.setRoomStatus(Roomstatus.Available);
            roomService.updateRoom(operationRoom.getRoomId(), operationRoom);
        }

        if (anesthesiaType != null) {
            surgery.setAnesthesiaType(anesthesiaType);
        }

        surgery.setRecoveryRoom(recoveryRoom);
        surgery.setPhase(SurgeryPhase.PHASE_THREE);
        surgery = surgeryRepository.save(surgery);

        Doctor doctor = surgery.getDoctor();
        if (doctor.getWorkStatus() == DoctorWorkStatus.BUSY) {
            doctorService.updateWorkStatus(doctor.getDoctorId(), DoctorWorkStatus.AVAILABLE);
        }

        return surgeryMapper.toResponseDTO(surgery);
    }

    // ============================================================
    // إغلاق العملية (PHASE_THREE → COMPLETED)
    // ============================================================
    @Override
    @Transactional
    public SurgeryResponseDTO completePhaseThree(Integer surgeryId,
                                                 List<SurgeryStaffRequestDTO> staffList) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (surgery.getPhase() != SurgeryPhase.PHASE_THREE) {
            throw new SurgeryInvalidPhaseException("العملية ليست في المرحلة الثالثة");
        }
        if (staffList == null || staffList.isEmpty()) {
            throw new IllegalArgumentException("يجب تسجيل فرد واحد على الأقل من طاقم الإفاقة");
        }

        boolean allWardStaff = staffList.stream().allMatch(s ->
                s.getRole() == Roleinsurgery.WARD_NURSE
                        || s.getRole() == Roleinsurgery.WARD_CLEANER);
        if (!allWardStaff) {
            throw new IllegalArgumentException("كل الطاقم يجب أن يكون من طاقم الإفاقة");
        }

        for (SurgeryStaffRequestDTO dto : staffList) {
            if (dto.getStaffId() == null) {
                throw new IllegalArgumentException("يجب تحديد رقم الموظف");
            }
            Staff staff = staffRepository.findById(dto.getStaffId())
                    .orElseThrow(() -> new IllegalArgumentException(
                            "الموظف غير موجود: " + dto.getStaffId()));

            SurgeryStaff ss = SurgeryStaff.builder()
                    .surgery(surgery)
                    .staff(staff)
                    .role(dto.getRole())
                    .build();
            surgeryStaffRepository.save(ss);
        }

        patientInvoiceService.createInvoiceForSurgery(surgeryId);

        surgery.setPhase(SurgeryPhase.COMPLETED);
        surgery.setSurgeryStatus(SurgeryStatus.COMPLETED);

        if (surgery.getRecoveryRoom() != null
                && surgery.getRecoveryRoom().getRoomStatus() == Roomstatus.Occupied) {
            Room recoveryRoom = surgery.getRecoveryRoom();
            recoveryRoom.setRoomStatus(Roomstatus.Preparing);
            roomService.updateRoom(recoveryRoom.getRoomId(), recoveryRoom);
        }

        releaseAnesthesiologists(surgeryId);

        return surgeryMapper.toResponseDTO(surgeryRepository.save(surgery));
    }

    // ============================================================
    // إلغاء العملية
    // ============================================================
    @Override
    @Transactional
    public void cancelSurgery(Integer surgeryId, String reason) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (surgery.getSurgeryStatus() == SurgeryStatus.CANCELLED) {
            throw new SurgeryCancellationNotAllowedException("العملية ملغاة بالفعل");
        }
        if (surgery.getSurgeryStatus() == SurgeryStatus.COMPLETED) {
            throw new SurgeryAlreadyCompletedException("لا يمكن إلغاء عملية مكتملة");
        }
        if (exportInvoiceService.hasActiveInvoiceForSurgery(surgeryId)) {
            throw new SurgeryHasActiveExportInvoiceException(
                    "لا يمكن إلغاء العملية — يوجد فاتورة صرف نشطة. " +
                            "اطلب من أمين المخزن إلغاء فاتورة الصرف أولاً، ثم أعد المحاولة."
            );
        }

        Doctor doctor = surgery.getDoctor();
        if (doctor.getWorkStatus() == DoctorWorkStatus.BUSY) {
            doctorService.updateWorkStatus(doctor.getDoctorId(), DoctorWorkStatus.AVAILABLE);
        }

        Room operationRoom = surgery.getOperationRoom();
        if (operationRoom != null && operationRoom.getRoomStatus() == Roomstatus.Occupied) {
            operationRoom.setRoomStatus(Roomstatus.Available);
            roomService.updateRoom(operationRoom.getRoomId(), operationRoom);
        }

        if (surgery.getRecoveryRoom() != null
                && surgery.getRecoveryRoom().getRoomStatus() == Roomstatus.Occupied) {
            Room recoveryRoom = surgery.getRecoveryRoom();
            recoveryRoom.setRoomStatus(Roomstatus.Available);
            roomService.updateRoom(recoveryRoom.getRoomId(), recoveryRoom);
        }

        surgery.setSurgeryStatus(SurgeryStatus.CANCELLED);
        surgery.setPhase(SurgeryPhase.CANCELLED);
        surgery.setCancelReason(reason);
        surgeryRepository.save(surgery);

        releaseAnesthesiologists(surgeryId);

        log.warn("تم إلغاء العملية #{} — السبب: {}", surgeryId, reason);
    }

    private void validateSurgeryTeamMember(SurgeryStaffRequestDTO dto) {
        Roleinsurgery role = dto.getRole();

        boolean isStaffRole = role == Roleinsurgery.OPERATIONS_NURSE
                || role == Roleinsurgery.OPERATIONS_CLEANER
                || role == Roleinsurgery.ANESTHESIA_TECH;

        boolean isDoctorRole = role == Roleinsurgery.ANESTHESIA_DOCTOR;

        if (isStaffRole) {
            if (dto.getStaffId() == null) {
                throw new IllegalArgumentException("يجب تحديد رقم الموظف للدور: " + role);
            }
            if (dto.getDoctorId() != null) {
                throw new IllegalArgumentException("هذا الدور مخصص للموظفين فقط: " + role);
            }
        } else if (isDoctorRole) {
            if (dto.getDoctorId() == null) {
                throw new IllegalArgumentException("يجب تحديد رقم الطبيب للدور: " + role);
            }
            if (dto.getStaffId() != null) {
                throw new IllegalArgumentException("هذا الدور مخصص للدكاترة فقط: " + role);
            }
        } else {
            throw new IllegalArgumentException("دور غير مسموح في مرحلة العمليات: " + role);
        }
    }

    private void releaseAnesthesiologists(Integer surgeryId) {
        List<SurgeryStaff> team = surgeryStaffRepository.findBySurgerySurgeryId(surgeryId);
        for (SurgeryStaff ss : team) {
            if (ss.getRole() == Roleinsurgery.ANESTHESIA_DOCTOR && ss.getDoctor() != null) {
                Doctor d = ss.getDoctor();
                if (d.getWorkStatus() == DoctorWorkStatus.BUSY) {
                    doctorService.updateWorkStatus(d.getDoctorId(), DoctorWorkStatus.AVAILABLE);
                    log.info("تم تحرير طبيب التخدير [{}] — حالته AVAILABLE", d.getDoctorFullName());
                }
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<SurgeryStaffResponseDTO> getSurgeryStaff(Integer surgeryId) {
        return surgeryStaffRepository.findBySurgerySurgeryId(surgeryId)
                .stream()
                .map(ss -> SurgeryStaffResponseDTO.builder()
                        .assignmentId(ss.getAssignmentId())
                        .staffId(ss.getStaff() != null ? ss.getStaff().getStaffId() : null)
                        .staffFullName(ss.getStaff() != null ? ss.getStaff().getStaffFullName() : null)
                        .doctorId(ss.getDoctor() != null ? ss.getDoctor().getDoctorId() : null)
                        .doctorFullName(ss.getDoctor() != null ? ss.getDoctor().getDoctorFullName() : null)
                        .role(ss.getRole())
                        .build())
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public int deleteAllCancelledSurgeries() {
        List<Surgery> cancelledSurgeries = surgeryRepository.findBySurgeryStatus(SurgeryStatus.CANCELLED);
        int deletedCount = 0;
        int skippedCount = 0;

        for (Surgery surgery : cancelledSurgeries) {
            try {
                deleteSurgeryCascade(surgery);
                deletedCount++;
            } catch (Exception e) {
                log.warn("تم تخطي العملية #{} — {}", surgery.getSurgeryId(), e.getMessage());
                skippedCount++;
            }
        }

        log.info("تم مسح {} عملية ملغاة، وتم تخطي {}", deletedCount, skippedCount);
        return deletedCount;
    }

    // ============================================================
    // استعادة عملية ملغاة
    // ✨ سياسة الاستعادة (الجديدة):
    //    - الدكتور: يُسمح بالاستعادة حتى لو عنده عملية تانية مجدولة
    //    - الغرفة:  يُسمح بالاستعادة حتى لو فيها عملية تانية مجدولة
    //    الحماية في startSurgery (workStatus + roomStatus)
    //    + DB constraints (uk_phase_two_per_*)
    // ============================================================
    @Override
    @Transactional
    public SurgeryResponseDTO restoreCancelledSurgery(Integer surgeryId) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (surgery.getSurgeryStatus() != SurgeryStatus.CANCELLED) {
            throw new IllegalStateException("العملية ليست ملغاة");
        }

        // ✨ حذفنا: فحص isDoctorBusyOnDate — يُسمح بالاستعادة
        // ✨ حذفنا: فحص isRoomBusyOnDate   — يُسمح بالاستعادة
        // الحماية في startSurgery + DB constraints

        surgery.setSurgeryStatus(SurgeryStatus.SCHEDULED);
        surgery.setPhase(SurgeryPhase.PHASE_ONE);
        surgery.setCancelReason(null);
        surgery.setRecoveryRoom(null);
        surgery.setAnesthesiaType(null);

        Surgery saved = surgeryRepository.save(surgery);
        log.info("تم إعادة العملية #{} للمرحلة الأولى", surgeryId);
        return surgeryMapper.toResponseDTO(saved);
    }

    @Override
    @Transactional
    public void deleteCancelledSurgery(Integer surgeryId) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (surgery.getSurgeryStatus() != SurgeryStatus.CANCELLED) {
            throw new IllegalStateException("لا يمكن حذف عملية غير ملغاة");
        }

        deleteSurgeryCascade(surgery);
        log.info("تم حذف العملية الملغاة #{}", surgeryId);
    }

    @Override
    @Transactional
    public SurgeryResponseDTO softDeleteCompletedSurgery(Integer surgeryId) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (surgery.getSurgeryStatus() != SurgeryStatus.COMPLETED) {
            throw new IllegalStateException("لا يمكن حذف عملية غير مكتملة");
        }
        if (Boolean.TRUE.equals(surgery.getDeleted())) {
            throw new IllegalStateException("العملية محذوفة بالفعل");
        }
        if (exportInvoiceService.hasActiveInvoiceForSurgery(surgeryId)) {
            throw new SurgeryHasActiveExportInvoiceException(
                    "لا يمكن حذف العملية لوجود فاتورة صرف نشطة. " +
                            "اطلب من أمين المخزن حذف فاتورة الصرف أولاً، ثم أعد المحاولة."
            );
        }

        surgery.setDeleted(true);
        Surgery saved = surgeryRepository.save(surgery);

        List<PatientInvoice> invoices = patientInvoiceRepository.findAllBySurgerySurgeryId(surgeryId);
        for (PatientInvoice inv : invoices) {
            if (!Boolean.TRUE.equals(inv.getDeleted())) {
                inv.setDeleted(true);
                inv.setDeletedBySurgery(true);
                patientInvoiceRepository.save(inv);
            }
        }

        log.warn("تم حذف العملية #{} (soft delete) مع فاتورتها", surgeryId);
        return surgeryMapper.toResponseDTO(saved);
    }

    @Override
    @Transactional
    public SurgeryResponseDTO restoreDeletedSurgery(Integer surgeryId) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (!Boolean.TRUE.equals(surgery.getDeleted())) {
            throw new IllegalStateException("العملية غير محذوفة");
        }

        surgery.setDeleted(false);
        Surgery saved = surgeryRepository.save(surgery);

        List<PatientInvoice> invoices = patientInvoiceRepository.findAllBySurgerySurgeryId(surgeryId);
        for (PatientInvoice inv : invoices) {
            if (Boolean.TRUE.equals(inv.getDeletedBySurgery())) {
                inv.setDeleted(false);
                inv.setDeletedBySurgery(false);
                patientInvoiceRepository.save(inv);
            }
        }

        log.info("تم إرجاع العملية #{}", surgeryId);
        return surgeryMapper.toResponseDTO(saved);
    }

    @Override
    @Transactional
    public void permanentDeleteSurgery(Integer surgeryId) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (!Boolean.TRUE.equals(surgery.getDeleted())) {
            throw new IllegalStateException(
                    "لا يمكن الحذف النهائي لعملية غير محذوفة. احذفها أولاً (soft delete)."
            );
        }

        deleteSurgeryCascade(surgery);
        log.warn("تم حذف العملية #{} نهائياً", surgeryId);
    }

    /**
     * ✨ تحرير الموارد (دكتور / غرفة عمليات / غرفة إفاقة / أطباء تخدير)
     *    قبل الحذف — يمنع stale BUSY/Occupied state نهائيًا.
     *
     * ✨ إصلاح TransientObjectException:
     *    - استخدام Bulk Delete مع clearAutomatically + flushAutomatically
     *    - ترتيب الحذف: الموارد → الأولاد (bulk) → العملية نفسها (bulk)
     *    - عدم استخدام entityManager.remove() المباشر لأنه يترك الكيان في حالة
     *      REMOVED داخل الـ persistence context مما يسبب cascade errors عند الـ commit
     */
    private void deleteSurgeryCascade(Surgery surgery) {
        Integer surgeryId = surgery.getSurgeryId();

        // ─── (1) تحرير الجراح الأساسي ───
        Doctor doctor = surgery.getDoctor();
        if (doctor != null && doctor.getWorkStatus() == DoctorWorkStatus.BUSY) {
            doctorService.updateWorkStatus(doctor.getDoctorId(), DoctorWorkStatus.AVAILABLE);
            log.info("تحرير الجراح [{}] قبل حذف العملية #{}", doctor.getDoctorFullName(), surgeryId);
        }

        // ─── (2) تحرير غرفة العمليات ───
        Room opRoom = surgery.getOperationRoom();
        if (opRoom != null && opRoom.getRoomStatus() == Roomstatus.Occupied) {
            opRoom.setRoomStatus(Roomstatus.Available);
            roomService.updateRoom(opRoom.getRoomId(), opRoom);
        }

        // ─── (3) تحرير غرفة الإفاقة ───
        Room recRoom = surgery.getRecoveryRoom();
        if (recRoom != null && recRoom.getRoomStatus() == Roomstatus.Occupied) {
            recRoom.setRoomStatus(Roomstatus.Available);
            roomService.updateRoom(recRoom.getRoomId(), recRoom);
        }

        // ─── (4) تحرير أطباء التخدير ───
        releaseAnesthesiologists(surgeryId);

        // ─── (5) حذف فواتير الصرف ───
        exportInvoiceService.deleteAllInvoicesForSurgery(surgeryId);

        // ─── (6) حذف طاقم العملية (bulk — يفرّغ الـ persistence context) ───
        surgeryStaffRepository.deleteBySurgerySurgeryId(surgeryId);

        // ─── (7) حذف فواتير المريض (bulk — بدل deleteAll) ───
        patientInvoiceRepository.deleteAllBySurgeryIdBulk(surgeryId);

        // ─── (8) حذف العملية نفسها (bulk — بدل delete(entity)) ───
        surgeryRepository.deleteByIdBulk(surgeryId);
    }

    @Override
    public SurgeryResponseDTO getSurgeryById(Integer surgeryId) {
        return surgeryMapper.toResponseDTO(getSurgeryEntity(surgeryId));
    }

    @Override
    public Page<SurgeryResponseDTO> getActiveSurgeries(Pageable pageable) {
        return surgeryRepository.findActiveByStatusNotIn(
                        List.of(SurgeryStatus.COMPLETED, SurgeryStatus.CANCELLED),
                        pageable)
                .map(surgeryMapper::toResponseDTO);
    }

    @Override
    public Page<SurgeryResponseDTO> searchSurgeries(
            Integer surgeryId, String patientName, String doctorName,
            Integer surgeryTypeId, Integer operationRoomId,
            LocalDate surgeryDateFrom, LocalDate surgeryDateTo,
            SurgeryStatus status, SurgeryPhase phase,
            Boolean showDeleted,
            Pageable pageable) {
        Specification<Surgery> spec = SurgerySpecification.filterSurgeries(
                surgeryId, patientName, doctorName, surgeryTypeId, operationRoomId,
                surgeryDateFrom, surgeryDateTo, status, phase, showDeleted);
        return surgeryRepository.findAll(spec, pageable)
                .map(surgeryMapper::toResponseDTO);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<SurgerySummaryDTO> searchSummariesByPhases(
            List<SurgeryPhase> phases,
            boolean showDeleted,
            Integer surgeryId,
            String patientName,
            String doctorName,
            Pageable pageable) {

        String safePatientName = (patientName == null || patientName.isBlank())
                ? null : patientName.trim();
        String safeDoctorName = (doctorName == null || doctorName.isBlank())
                ? null : doctorName.trim();

        return surgeryRepository.findSummariesByPhases(
                phases, showDeleted, surgeryId,
                safePatientName, safeDoctorName, pageable);
    }

    private Surgery getSurgeryEntity(Integer surgeryId) {
        return surgeryRepository.findById(surgeryId)
                .orElseThrow(() -> new SurgeryNotFoundException("العملية غير موجودة"));
    }

    @Override
    @Transactional
    public SurgeryResponseDTO startDirectRecovery(Integer surgeryId, Integer recoveryRoomId,
                                                  SurgeryStaffListRequestDTO request) {
        Surgery surgery = getSurgeryEntity(surgeryId);

        if (surgery.getPhase() != SurgeryPhase.PHASE_ONE) {
            throw new SurgeryInvalidPhaseException("العملية ليست في المرحلة الأولى");
        }
        if (surgery.getSurgeryStatus() == SurgeryStatus.CANCELLED) {
            throw new SurgeryCancellationNotAllowedException("لا يمكن بدء إفاقة لعملية ملغاة");
        }
        if (surgery.getSurgeryStatus() == SurgeryStatus.COMPLETED) {
            throw new SurgeryAlreadyCompletedException("العملية مكتملة بالفعل");
        }

        Room recoveryRoom = roomService.getRoomById(recoveryRoomId);
        if (recoveryRoom.getRoomStatus() != Roomstatus.Available
                || (recoveryRoom.getRoomClass() != Roomclass.INTERNAL_STANDARD
                && recoveryRoom.getRoomClass() != Roomclass.INTERNAL_VIP)) {
            throw new SurgeryOperationRoomNotAvailableException("غرفة الإفاقة غير متاحة");
        }

        if (request != null && request.getStaffList() != null) {
            for (SurgeryStaffRequestDTO dto : request.getStaffList()) {
                if (dto.getStaffId() == null) continue;
                Staff staff = staffRepository.findById(dto.getStaffId())
                        .orElseThrow(() -> new IllegalArgumentException(
                                "الموظف غير موجود: " + dto.getStaffId()));
                surgeryStaffRepository.save(SurgeryStaff.builder()
                        .surgery(surgery)
                        .staff(staff)
                        .role(dto.getRole())
                        .build());
            }
        }

        recoveryRoom.setRoomStatus(Roomstatus.Occupied);
        roomService.updateRoom(recoveryRoomId, recoveryRoom);

        Room opRoom = surgery.getOperationRoom();
        if (opRoom != null && opRoom.getRoomStatus() == Roomstatus.Occupied) {
            opRoom.setRoomStatus(Roomstatus.Available);
            roomService.updateRoom(opRoom.getRoomId(), opRoom);
        }

        surgery.setRecoveryRoom(recoveryRoom);
        surgery.setPhase(SurgeryPhase.PHASE_THREE);
        surgery.setSurgeryStatus(SurgeryStatus.IN_PROGRESS);
        surgery.setDirectRecovery(true);

        log.info("تم بدء إفاقة مباشرة للعملية #{} في غرفة {} (بدون إجراء عملية)",
                surgeryId, recoveryRoom.getRoomNumber());

        return surgeryMapper.toResponseDTO(surgeryRepository.save(surgery));
    }
}