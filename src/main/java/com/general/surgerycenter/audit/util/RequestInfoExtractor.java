package com.general.surgerycenter.audit.util;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

public final class RequestInfoExtractor {

    private RequestInfoExtractor() {}

    public static HttpServletRequest currentRequest() {
        var attrs = RequestContextHolder.getRequestAttributes();
        return attrs instanceof ServletRequestAttributes sra
                ? sra.getRequest()
                : null;
    }

    public static String clientIp() {
        HttpServletRequest r = currentRequest();
        if (r == null) return null;

        String xff = r.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        String realIp = r.getHeader("X-Real-IP");
        return (realIp != null && !realIp.isBlank()) ? realIp : r.getRemoteAddr();
    }

    public static String userAgent() {
        HttpServletRequest r = currentRequest();
        return r == null ? null : r.getHeader("User-Agent");
    }
}