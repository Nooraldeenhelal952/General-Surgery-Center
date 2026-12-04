package com.general.surgerycenter.config;

import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SecurityUtils {

    private final UserAccountRepository userAccountRepository;

    /**
     * إرجاع اسم المستخدم الحالي من SecurityContext
     */
    public  String getCurrentUsername() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.isAuthenticated()) {
            return authentication.getName();
        }
        throw new IllegalStateException("لا يوجد مستخدم مسجل الدخول");
    }

    /**
     * إرجاع كائن UserAccount الكامل للمستخدم الحالي
     */
    public  UserAccount getCurrentUser() {
        String username = getCurrentUsername();
        return userAccountRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalStateException("المستخدم غير موجود في قاعدة البيانات"));
    }

    /**
     * إرجاع ID المستخدم الحالي
     */
    public Integer getCurrentUserId() {
        return getCurrentUser().getUserId();  // يجب أن يكون هذا هو user_id
    }
}