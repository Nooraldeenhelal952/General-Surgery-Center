package com.general.surgerycenter.user.repository;

import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.entity.UserRole;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserAccountRepository extends JpaRepository<UserAccount, Integer>,
        JpaSpecificationExecutor<UserAccount> {

    // ✅ نجيب الـ staff مع الـ user في نفس الـ Query
    @EntityGraph(attributePaths = {"staff"})
    Optional<UserAccount> findByUsername(String username);

    boolean existsByUsername(String username);

    @EntityGraph(attributePaths = {"staff"})
    Optional<UserAccount> findByStaff_StaffId(Integer staffId);

    @EntityGraph(attributePaths = {"staff"})
    List<UserAccount> findByRole(UserRole role);

    @EntityGraph(attributePaths = {"staff"})
    List<UserAccount> findByIsActive(Boolean isActive);

    // ✅ للحالات اللي بتستخدم findAll()
    @Override
    @EntityGraph(attributePaths = {"staff"})
    List<UserAccount> findAll();

    // ✅ للحالات اللي بتستخدم findById()
    @Override
    @EntityGraph(attributePaths = {"staff"})
    Optional<UserAccount> findById(Integer id);
}