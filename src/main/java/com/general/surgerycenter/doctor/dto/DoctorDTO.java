package com.general.surgerycenter.doctor.dto;

import lombok.Data;

@Data
public class DoctorDTO {
    private String doctorFullName;
    private String doctorPhone;
    private String doctorNationalID;
    private Integer specializationId;  // استقبال ID التخصص بدلاً من النص
    private String doctorAddress;
    private String doctorDateOfBirth;
    private String workStatus;
    private boolean isActive;
}