package com.general.surgerycenter.surgery.entity;

public enum SurgeryPhase {
    PHASE_ONE,      // بعد إنشاء العملية (المرحلة الأولى)
    PHASE_TWO,      // بعد إدخال طاقم الجراحة (المرحلة الثانية)
    PHASE_THREE,    // أثناء الإفاقة (المرحلة الثالثة)
    COMPLETED,      // بعد إغلاق المرحلة الثالثة
    CANCELLED       // ملغاة
}