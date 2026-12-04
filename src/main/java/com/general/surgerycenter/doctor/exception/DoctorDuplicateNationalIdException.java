package com.general.surgerycenter.doctor.exception;

public class DoctorDuplicateNationalIdException extends RuntimeException{
    public DoctorDuplicateNationalIdException(String message){
        super(message);
    }
}
