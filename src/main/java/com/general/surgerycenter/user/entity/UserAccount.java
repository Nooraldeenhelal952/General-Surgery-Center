package com.general.surgerycenter.user.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.general.surgerycenter.staff.entity.Staff;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
@Builder
@Entity
@Table(name = "user_accounts")
public class UserAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "User_ID")
    private Integer userId;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Staff_ID", unique = true)
    private Staff staff;

    @Column(name = "Username", nullable = false, unique = true, length = 50)
    private String username;

    // ✅ حماية: الباسورد لا يُسلسل أبدًا في JSON — حتى لو رجع Entity بالخطأ
    @JsonIgnore
    @Column(name = "Password_Hash", nullable = false)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(name = "Role", nullable = false)
    private UserRole role;

    @Column(name = "Is_Active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @Column(name = "Last_Login_Date")
    private LocalDateTime lastLoginDate;
}