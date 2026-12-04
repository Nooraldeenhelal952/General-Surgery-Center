package com.general.surgerycenter;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;   // ← ✨ استيراد

@SpringBootTest
@ActiveProfiles("test")   // ← ✨ السطر الجديد
class DemoApplicationTests {

    @Test
    void contextLoads() {
    }
}