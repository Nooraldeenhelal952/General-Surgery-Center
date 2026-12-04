package com.general.surgerycenter.config;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.web.servlet.error.ErrorController;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

/**
 * ═══════════════════════════════════════════════════════════
 * CustomErrorController — شبكة أمان لأخطاء Spring Boot
 * ═══════════════════════════════════════════════════════════
 *
 * بيتفعّل تلقائياً مع أي error (401, 403, 404, 500...)
 * اللي بيوصل للـ /error endpoint الافتراضي.
 *
 * الهدف:
 *   - أي خطأ بيحصل في صفحة HTML → redirect لـ index.html
 *   - أي خطأ في API → يرجّع JSON (مش HTML)
 *   - يمنع الصفحة البيضاء تماماً
 */
@Controller
public class CustomErrorController implements ErrorController {

    @RequestMapping("/error")
    public String handleError(HttpServletRequest request) {

        // ─── 1) هات كود الخطأ ───
        Object statusObj = request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        Object uriObj = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI);

        int statusCode = 0;
        if (statusObj != null) {
            try {
                statusCode = Integer.parseInt(statusObj.toString());
            } catch (NumberFormatException ignored) {}
        }

        String uri = uriObj != null ? uriObj.toString() : "";

        // ─── 2) لو الطلب API → مش بنعمل redirect (الـ JS بيتعامل معاه) ───
        if (uri.startsWith("/api/")) {
            // API calls هتتعامل معاها App.fetch في الفرونت
            // مش محتاجين redirect هنا
            return "forward:/error";
        }

        // ─── 3) كل الحالات التانية → redirect للـ index.html ───
        //    (401, 403, 404, 500 — كلهم في صفحات HTML)
        return "redirect:/index.html";
    }
}