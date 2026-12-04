package com.general.surgerycenter.user.controller;

import com.general.surgerycenter.user.dto.LoginDTO;
import com.general.surgerycenter.user.dto.UserAccountResponseDTO;
import com.general.surgerycenter.user.service.UserAccountService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserAccountController {

    @Autowired
    private UserAccountService userService;

    // ✅ إصلاح: بنستقبل HttpServletResponse ونبعته للـ service
    @PostMapping("/login")
    public ResponseEntity<UserAccountResponseDTO> login(
            @Valid @RequestBody LoginDTO loginDTO,
            HttpServletRequest request,
            HttpServletResponse response) {
        return ResponseEntity.ok(
                userService.login(
                        loginDTO.getUsername(),
                        loginDTO.getPassword(),
                        request,
                        response
                )
        );
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/{id}")
    public ResponseEntity<UserAccountResponseDTO> getUserById(@PathVariable Integer id) {
        return ResponseEntity.ok(userService.getUserById(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/username/{username}")
    public ResponseEntity<UserAccountResponseDTO> getUserByUsername(@PathVariable String username) {
        return ResponseEntity.ok(userService.getUserByUsername(username));
    }
}