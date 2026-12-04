package com.general.surgerycenter.surgery.entity;

public enum Roleinsurgery {
    // ─── طاقم الموظفين ───
    OPERATIONS_CLEANER,   // عامل نظافة عمليات
    WARD_CLEANER,         // عامل نظافة داخلي (غرفة إفاقة)
    OPERATIONS_NURSE,     // ممرض عمليات
    WARD_NURSE,           // ممرض داخلي (غرفة إفاقة)
    ANESTHESIA_TECH,      // فني تخدير (من Staff)

    // ─── طاقم الدكاترة ─── ✨ جديد
    ANESTHESIA_DOCTOR     // طبيب تخدير (من Doctor)
}