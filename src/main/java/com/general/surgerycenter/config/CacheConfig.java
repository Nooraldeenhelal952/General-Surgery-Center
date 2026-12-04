package com.general.surgerycenter.config;

import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableCaching
public class CacheConfig {
    // Spring هيستخدم ConcurrentMapCacheManager تلقائياً
}