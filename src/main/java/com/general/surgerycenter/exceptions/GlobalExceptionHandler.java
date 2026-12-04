package com.general.surgerycenter.exceptions;

import com.general.surgerycenter.doctor.exception.*;
import com.general.surgerycenter.equipment.exception.*;
import com.general.surgerycenter.item.exception.*;
import com.general.surgerycenter.loans.exception.InvalidRepaymentException;
import com.general.surgerycenter.loans.exception.LoanNotFoundException;
import com.general.surgerycenter.loans.exception.RepaymentNotFoundException;
import com.general.surgerycenter.maintenance.exception.*;
import com.general.surgerycenter.patients.exception.PatientDuplicateNationalIdException;
import com.general.surgerycenter.patients.exception.PatientDuplicatePhoneException;
import com.general.surgerycenter.patients.exception.PatientInUseException;
import com.general.surgerycenter.patients.exception.PatientNotFoundException;
import com.general.surgerycenter.room.exception.*;
import com.general.surgerycenter.staff.exception.*;
import com.general.surgerycenter.surgery.exceptions.*;
import com.general.surgerycenter.user.exception.*;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ConstraintViolationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class GlobalExceptionHandler {

    // ═══════════════════════════════════════════════════════
    //  Helper
    // ═══════════════════════════════════════════════════════
    private ResponseEntity<Map<String, Object>> buildErrorResponse(HttpStatus status, String message) {
        Map<String, Object> body = new HashMap<>();
        body.put("timestamp", LocalDateTime.now());
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("message", message);
        return ResponseEntity.status(status).body(body);
    }

    // ═══════════════════════════════════════════════════════
    //  🔐 استثناءات أمنية
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, Object>> handleAccessDenied(AccessDeniedException ex) {
        log.warn("محاولة وصول غير مصرح بها: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.FORBIDDEN, "ليس لديك صلاحية للوصول إلى هذا المورد");
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<Map<String, Object>> handleAuthentication(AuthenticationException ex) {
        log.warn("محاولة مصادقة فاشلة: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.UNAUTHORIZED, "يجب تسجيل الدخول أولاً");
    }

    // ═══════════════════════════════════════════════════════
    //  🔑 تسجيل الدخول
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidCredentials(InvalidCredentialsException ex) {
        return buildErrorResponse(HttpStatus.UNAUTHORIZED, ex.getMessage());
    }

    @ExceptionHandler(UserInactiveException.class)
    public ResponseEntity<Map<String, Object>> handleUserInactive(UserInactiveException ex) {
        return buildErrorResponse(HttpStatus.FORBIDDEN, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  ⚠️ التحقق من البيانات
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidationExceptions(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (var error : ex.getBindingResult().getAllErrors()) {
            if (error instanceof FieldError fe) {
                fieldErrors.put(fe.getField(), fe.getDefaultMessage());
            } else {
                fieldErrors.put(error.getObjectName(), error.getDefaultMessage());
            }
        }

        // ✨ رسالة أوضح — بتجمع كل الحقول المرفوضة
        String summary = fieldErrors.entrySet().stream()
                .map(e -> e.getKey() + ": " + e.getValue())
                .reduce((a, b) -> a + " | " + b)
                .orElse("بيانات غير صالحة");

        Map<String, Object> body = new HashMap<>();
        body.put("timestamp", LocalDateTime.now());
        body.put("status", HttpStatus.BAD_REQUEST.value());
        body.put("error", HttpStatus.BAD_REQUEST.getReasonPhrase());
        body.put("message", summary);
        body.put("fieldErrors", fieldErrors);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<Map<String, Object>> handleConstraintViolation(ConstraintViolationException ex) {
        String msg = ex.getConstraintViolations().stream()
                .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                .findFirst()
                .orElse("بيانات غير صالحة");
        return buildErrorResponse(HttpStatus.BAD_REQUEST, msg);
    }

    // ═══════════════════════════════════════════════════════
    //  👥 الموظفين
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(StaffNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleStaffNotFound(StaffNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(StaffDuplicateNationalIdException.class)
    public ResponseEntity<Map<String, Object>> handleStaffDuplicateNationalId(StaffDuplicateNationalIdException ex) {
        log.warn("Staff duplicate national id: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT,
                ex.getMessage() + " — استخدم رقمًا قوميًا مختلفًا أو عدّل بيانات الموظف الموجود.");
    }

    @ExceptionHandler(StaffDuplicatePhoneException.class)
    public ResponseEntity<Map<String, Object>> handleStaffDuplicatePhone(StaffDuplicatePhoneException ex) {
        log.warn("Staff duplicate phone: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT,
                ex.getMessage() + " — استخدم رقم هاتف مختلفًا أو عدّل بيانات الموظف الموجود.");
    }

    @ExceptionHandler(StaffSalaryNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleStaffSalaryNotFound(StaffSalaryNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(StaffIdRequiredException.class)
    public ResponseEntity<Map<String, Object>> handleStaffIdRequired(StaffIdRequiredException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  🔐 المستخدمين
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(UserNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleUserNotFound(UserNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(UsernameAlreadyExistsException.class)
    public ResponseEntity<Map<String, Object>> handleUsernameAlreadyExists(UsernameAlreadyExistsException ex) {
        log.warn("Username already exists: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT,
                ex.getMessage() + " — اختر اسم مستخدم مختلفًا.");
    }

    @ExceptionHandler(StaffCannotHaveUserException.class)
    public ResponseEntity<Map<String, Object>> handleStaffCannotHaveUser(StaffCannotHaveUserException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(UserHasAuditLogsException.class)
    public ResponseEntity<Map<String, Object>> handleUserHasAuditLogs(UserHasAuditLogsException ex) {
        log.warn("Hard delete blocked by audit logs: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  👨‍⚕️ الأطباء
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(DoctorNonExistException.class)
    public ResponseEntity<Map<String, Object>> handleDoctorNonExist(DoctorNonExistException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(DoctorDuplicateNationalIdException.class)
    public ResponseEntity<Map<String, Object>> handleDoctorDuplicateNationalId(DoctorDuplicateNationalIdException ex) {
        log.warn("Doctor duplicate national id: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT,
                ex.getMessage() + " — استخدم رقمًا قوميًا مختلفًا.");
    }

    @ExceptionHandler(DoctorInUseException.class)
    public ResponseEntity<Map<String, Object>> handleDoctorInUse(DoctorInUseException ex) {
        log.warn("Doctor hard delete blocked: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(SpecializationInUseException.class)
    public ResponseEntity<Map<String, Object>> handleSpecializationInUse(SpecializationInUseException ex) {
        log.warn("Specialization hard delete blocked: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  🚪 الغرف
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(RoomNumberRequiredException.class)
    public ResponseEntity<Map<String, Object>> handleRoomNumberRequired(RoomNumberRequiredException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(RoomNumberAlreadyExistsException.class)
    public ResponseEntity<Map<String, Object>> handleRoomNumberAlreadyExists(RoomNumberAlreadyExistsException ex) {
        log.warn("Room number already exists: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT,
                ex.getMessage() + " — اختر رقم غرفة مختلفًا.");
    }

    @ExceptionHandler(RoomNumberNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleRoomNumberNotFound(RoomNumberNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(RoomInUseException.class)
    public ResponseEntity<Map<String, Object>> handleRoomInUse(RoomInUseException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(RoomBusyException.class)
    public ResponseEntity<Map<String, Object>> handleRoomBusy(RoomBusyException ex) {
        log.warn("Room operation blocked (busy): {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  🔧 الصيانات
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(MaintenanceRecordNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleMaintenanceNotFound(MaintenanceRecordNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(MaintenanceTypeRequiredException.class)
    public ResponseEntity<Map<String, Object>> handleMaintenanceTypeRequired(MaintenanceTypeRequiredException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(MaintenancePriceInvalidException.class)
    public ResponseEntity<Map<String, Object>> handleMaintenancePriceInvalid(MaintenancePriceInvalidException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(MaintenanceDateInvalidException.class)
    public ResponseEntity<Map<String, Object>> handleMaintenanceDateInvalid(MaintenanceDateInvalidException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(MaintenanceTypeNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleMaintenanceTypeNotFound(MaintenanceTypeNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(MaintenanceTypeAlreadyExistsException.class)
    public ResponseEntity<Map<String, Object>> handleMaintenanceTypeAlreadyExists(MaintenanceTypeAlreadyExistsException ex) {
        log.warn("Maintenance type already exists: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  ⚙️ المعدات
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(EquipmentNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleEquipmentNotFound(EquipmentNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(EquipmentDuplicateNameException.class)
    public ResponseEntity<Map<String, Object>> handleEquipmentDuplicateName(EquipmentDuplicateNameException ex) {
        log.warn("Equipment duplicate name: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(EquipmentDuplicateSerialException.class)
    public ResponseEntity<Map<String, Object>> handleEquipmentDuplicateSerial(EquipmentDuplicateSerialException ex) {
        log.warn("Equipment duplicate serial: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(EquipmentInvalidStatusException.class)
    public ResponseEntity<Map<String, Object>> handleEquipmentInvalidStatus(EquipmentInvalidStatusException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  📦 العناصر — NOT FOUND (404)
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler({
            ItemNotFoundException.class,
            BatchNotFoundException.class,
            ExportInvoiceNotFoundException.class,
            PurchaseInvoiceNotFoundException.class,
            ResourceNotFoundException.class,
            EntityNotFoundException.class
    })
    public ResponseEntity<Map<String, Object>> handleItemNotFound(RuntimeException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  📦 العناصر — CONFLICT (409)
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler({
            DuplicatedItemNameException.class,
            BatchNumberAlreadyExistsException.class,
            ExportInvoiceAlreadyExistsException.class,
            InvoiceAlreadyCancelledException.class,
            InvoiceNotCancelledException.class,
            InvoiceHasActiveDeductionsException.class,
            BatchRestoreExceedsReceivedException.class,
            InsufficientStockException.class,
            ItemIsUsedException.class,
            InsufficientBatchQuantityException.class
    })
    public ResponseEntity<Map<String, Object>> handleItemConflict(RuntimeException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  📦 العناصر — BAD REQUEST (400)
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler({
            BatchNotActiveException.class,
            ExpiredBatchException.class,
            PriceBelowMinSaleException.class,
            ItemRequiredException.class,
            ItemPriceMustBeLargerThanZEROException.class,
            UnitRequiredException.class
    })
    public ResponseEntity<Map<String, Object>> handleItemBadRequest(RuntimeException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  🧑‍🤝‍🧑 المرضى
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(PatientNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handlePatientNotFound(PatientNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(PatientDuplicateNationalIdException.class)
    public ResponseEntity<Map<String, Object>> handlePatientDuplicateNationalId(PatientDuplicateNationalIdException ex) {
        log.warn("Patient duplicate national id: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT,
                ex.getMessage() + " — استخدم رقمًا قوميًا مختلفًا.");
    }

    @ExceptionHandler(PatientDuplicatePhoneException.class)
    public ResponseEntity<Map<String, Object>> handlePatientDuplicatePhone(PatientDuplicatePhoneException ex) {
        log.warn("Patient duplicate phone: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT,
                ex.getMessage() + " — استخدم رقم هاتف مختلفًا.");
    }

    @ExceptionHandler(PatientInUseException.class)
    public ResponseEntity<Map<String, Object>> handlePatientInUse(PatientInUseException ex) {
        log.warn("Patient in use: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  🩺 أنواع العمليات
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(SurgeryTypeNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryTypeNotFound(SurgeryTypeNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(SurgeryTypeDuplicateNameException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryTypeDuplicateName(SurgeryTypeDuplicateNameException ex) {
        log.warn("Surgery type duplicate name: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(SurgeryTypeAlreadyExistsException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryTypeAlreadyExists(SurgeryTypeAlreadyExistsException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(SurgeryTypeInUseException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryTypeInUse(SurgeryTypeInUseException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  🔪 العمليات الجراحية
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(SurgeryNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryNotFound(SurgeryNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(SurgeryInvalidPhaseException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryInvalidPhase(SurgeryInvalidPhaseException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(SurgeryOperationRoomNotAvailableException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryRoomNotAvailable(SurgeryOperationRoomNotAvailableException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(SurgeryDoctorBusyException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryDoctorBusy(SurgeryDoctorBusyException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(SurgeryAlreadyCompletedException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryAlreadyCompleted(SurgeryAlreadyCompletedException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(SurgeryCancellationNotAllowedException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryCancellationNotAllowed(SurgeryCancellationNotAllowedException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  💰 السلف
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(LoanNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleLoanNotFound(LoanNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(RepaymentNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleRepaymentNotFound(RepaymentNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(InvalidRepaymentException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidRepayment(InvalidRepaymentException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  🔍 404
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNoResourceFound(NoResourceFoundException ex) {
        log.warn("طلب مورد غير موجود: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.NOT_FOUND, "المورد المطلوب غير موجود");
    }

    @ExceptionHandler(NoHandlerFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNoHandlerFound(NoHandlerFoundException ex) {
        log.warn("No handler found for: {} {}", ex.getHttpMethod(), ex.getRequestURL());
        return buildErrorResponse(HttpStatus.NOT_FOUND, "المسار المطلوب غير موجود");
    }

    // ═══════════════════════════════════════════════════════
    //  📨 أخطاء الطلب (400)
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Map<String, Object>> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
        String name = ex.getName();
        String value = ex.getValue() != null ? ex.getValue().toString() : "";
        String msg = "قيمة غير صالحة للمعامل '" + name + "': " + value;
        return buildErrorResponse(HttpStatus.BAD_REQUEST, msg);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleNotReadable(HttpMessageNotReadableException ex) {
        log.warn("فشل قراءة جسم الطلب: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.BAD_REQUEST, "صيغة البيانات المُرسلة غير صحيحة");
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<Map<String, Object>> handleMissingParam(MissingServletRequestParameterException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST,
                "المعامل المطلوب مفقود: " + ex.getParameterName());
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<Map<String, Object>> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        return buildErrorResponse(HttpStatus.METHOD_NOT_ALLOWED,
                "الطريقة " + ex.getMethod() + " غير مدعومة لهذا المسار");
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<Map<String, Object>> handleMediaTypeNotSupported(HttpMediaTypeNotSupportedException ex) {
        return buildErrorResponse(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "نوع المحتوى " + ex.getContentType() + " غير مدعوم");
    }

    // ═══════════════════════════════════════════════════════
    //  ✨ IllegalArgumentException فقط — 400 (بدون IllegalStateException)
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler({
            InvalidPhoneNumberException.class,
            InvalidNationalIdException.class,
            IllegalArgumentException.class
    })
    public ResponseEntity<Map<String, Object>> handleBadRequestArgs(RuntimeException ex) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(DuplicateNationalIdException.class)
    public ResponseEntity<Map<String, Object>> handleDuplicateNationalId(DuplicateNationalIdException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT,
                ex.getMessage() + " — هذا الرقم القومي مستخدم بالفعل.");
    }

    // ═══════════════════════════════════════════════════════
    //  ⚡ Business Rule Violations — IllegalStateException (409)
    //  ✨ جديد: قواعد العمل (رفض الحذف لوجود فواتير، محاولة تعديل فاتورة
    //     ملغاة، محاولة استعادة فاتورة نشطة، إلخ) → 409 CONFLICT
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalState(IllegalStateException ex) {
        log.warn("Business rule violation: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  🔒 DataIntegrityViolation — رسائل ذكية حسب نوع المشكلة
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
        String rootMsg = ex.getRootCause() != null ? ex.getRootCause().getMessage() : "";
        String errorMsg;
        HttpStatus status;

        // ✨ تحليل رسالة MySQL لتحديد نوع المشكلة
        if (rootMsg.contains("Duplicate entry")) {
            errorMsg = "هذه البيانات مسجلة بالفعل في النظام. يرجى استخدام قيمة مختلفة.";
            status = HttpStatus.CONFLICT;
        } else if (rootMsg.contains("foreign key constraint") || rootMsg.contains("Cannot delete or update a parent row")) {
            errorMsg = "لا يمكن إتمام العملية: يوجد سجلات مرتبطة أخرى في النظام تعتمد على هذه البيانات.";
            status = HttpStatus.CONFLICT;
        } else if (rootMsg.contains("cannot be null") || rootMsg.contains("doesn't have a default value")) {
            errorMsg = "يوجد حقل مطلوب لم يتم إدخاله. يرجى التأكد من تعبئة جميع الحقول المطلوبة.";
            status = HttpStatus.BAD_REQUEST;
        } else if (rootMsg.contains("Data too long")) {
            errorMsg = "البيانات المُدخلة أطول من المسموح به في أحد الحقول.";
            status = HttpStatus.BAD_REQUEST;
        } else {
            errorMsg = "لا يمكن إتمام العملية: البيانات غير متوافقة مع قيود قاعدة البيانات.";
            status = HttpStatus.CONFLICT;
        }

        log.error("DB constraint violation — root: {}", rootMsg);
        return buildErrorResponse(status, errorMsg);
    }

    // ═══════════════════════════════════════════════════════
    //  🔪 العمليات الجراحية — فاتورة صرف نشطة
    //  ✨ مُعدّل: استخدام buildErrorResponse للاتساق
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(SurgeryHasActiveExportInvoiceException.class)
    public ResponseEntity<Map<String, Object>> handleSurgeryHasActiveExportInvoice(
            SurgeryHasActiveExportInvoiceException ex) {
        log.warn("محاولة حذف/إلغاء عملية بفاتورة صرف نشطة: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    // ═══════════════════════════════════════════════════════
    //  🔐 Locking
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(OptimisticLockingFailureException.class)
    public ResponseEntity<Map<String, Object>> handleOptimisticLock(OptimisticLockingFailureException ex) {
        log.warn("Optimistic lock conflict: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT,
                "تم تعديل هذه البيانات من قبل مستخدم آخر في نفس الوقت. " +
                        "أعد تحميل الصفحة لرؤية أحدث نسخة، ثم حاول مرة أخرى.");
    }

    @ExceptionHandler(PessimisticLockingFailureException.class)
    public ResponseEntity<Map<String, Object>> handlePessimisticLock(PessimisticLockingFailureException ex) {
        log.warn("Pessimistic lock timeout: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT,
                "هذه البيانات مقفولة حاليًا من عملية أخرى. " +
                        "انتظر قليلًا ثم حاول مرة أخرى.");
    }

    // ═══════════════════════════════════════════════════════
    //  🚨 Fallback — أي استثناء غير متوقع
    // ═══════════════════════════════════════════════════════
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGenericException(Exception ex) {
        log.error("حدث خطأ غير متوقع [{}]: ", ex.getClass().getSimpleName(), ex);
        return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR,
                "حدث خطأ داخلي في الخادم. يرجى المحاولة لاحقًا أو التواصل مع الدعم الفني.");
    }
}