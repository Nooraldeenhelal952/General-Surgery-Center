package com.general.surgerycenter.room.entity;

public enum Roomstatus {
    Available,
    Occupied,
    Preparing,   // جديدة: بعد خروج المريض وقبل التجهيز
    Maintenance
}