package com.general.surgerycenter.user.service;

import com.general.surgerycenter.user.dto.UserAccountRequestDTO;
import com.general.surgerycenter.user.dto.UserAccountResponseDTO;
import com.general.surgerycenter.user.entity.UserRole;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface UserAccountService {

    UserAccountResponseDTO createUser(UserAccountRequestDTO dto);

    UserAccountResponseDTO updateUser(Integer userId, UserAccountRequestDTO dto);

    void changePassword(Integer userId, String oldPassword, String newPassword);

    void deleteUser(Integer userId);

    void hardDeleteUser(Integer userId);

    UserAccountResponseDTO getUserById(Integer userId);

    UserAccountResponseDTO getUserByUsername(String username);

    // ✅ paginated
    Page<UserAccountResponseDTO> getAllUsers(Pageable pageable);

    // List — للـ dropdowns
    List<UserAccountResponseDTO> getUsersByRole(UserRole role);

    List<UserAccountResponseDTO> getActiveUsers();

    UserAccountResponseDTO assignStaffToUser(Integer userId, Integer staffId);

    UserAccountResponseDTO unassignStaffFromUser(Integer userId);

    UserAccountResponseDTO login(String username, String password,
                                 HttpServletRequest request,
                                 HttpServletResponse response);

    // ✅ paginated
    Page<UserAccountResponseDTO> searchUsers(Integer id, String username, UserRole role,
                                             Pageable pageable);
}