package com.general.surgerycenter.doctor.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class SpecializationDTO {
    private Integer id;

    @NotBlank(message = "اسم التخصص مطلوب")
    @Size(max = 100, message = "اسم التخصص لا يزيد عن 100 حرف")
    private String name;

    private Boolean isActive;

    // Getters and Setters
    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }
}