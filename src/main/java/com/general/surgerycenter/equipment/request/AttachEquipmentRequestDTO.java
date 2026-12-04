package com.general.surgerycenter.equipment.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AttachEquipmentRequestDTO {

    @NotNull(message = "معرّف فاتورة الصرف مطلوب")
    private Integer invoiceId;

    @NotNull(message = "معرّف الجهاز مطلوب")
    private Integer equipmentId;

    @NotNull(message = "عدد الدقائق المستخدمة مطلوب")
    @Min(value = 1, message = "عدد الدقائق يجب أن يكون دقيقة واحدة على الأقل")
    private Integer minutesUsed;
}