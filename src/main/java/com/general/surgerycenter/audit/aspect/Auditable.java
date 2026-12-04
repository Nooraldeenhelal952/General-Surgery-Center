package com.general.surgerycenter.audit.aspect;

import com.general.surgerycenter.audit.entity.AuditAction;

import java.lang.annotation.*;

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface Auditable {

    /** نوع الحركة (إلزامي) */
    AuditAction action();

    /** اسم الكيان — لو فاضي بيتستنتج من اسم الـ Controller */
    String entityType() default "";

    /** وصف بشري للحركة */
    String description() default "";

    /** اسم الـ path variable اللي فيه الـ entityId (زي "id" أو "invoiceId") */
    String idParam() default "";
}