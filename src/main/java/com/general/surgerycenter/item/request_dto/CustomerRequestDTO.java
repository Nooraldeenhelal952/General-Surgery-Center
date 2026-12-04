package com.general.surgerycenter.item.request_dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomerRequestDTO {

    @NotBlank(message = "اسم العميل مطلوب")
    @Size(max = 100, message = "اسم العميل لا يمكن أن يتجاوز 100 حرف")
    private String name;

    @Pattern(
            regexp = "^$|^01[0-9]{9}$",
            message = "رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقم بالظبط"
    )
    private String phone;

    @Pattern(
            regexp = "^$|^[0-9]{14}$",
            message = "الرقم القومي يجب أن يتكون من 14 رقم بالظبط"
    )
    private String nationalId;

    @Size(max = 200, message = "العنوان لا يمكن أن يتجاوز 200 حرف")
    private String address;

    @Size(max = 500, message = "الملاحظات لا يمكن أن تتجاوز 500 حرف")
    private String notes;

    // Constructor للتوافق مع findOrCreate
    public CustomerRequestDTO(String name, String phone) {
        this.name = name;
        this.phone = phone;
    }
}