package com.general.surgerycenter.monitoring.controller;

import io.micrometer.core.instrument.Meter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.actuate.web.exchanges.HttpExchange;
import org.springframework.boot.actuate.web.exchanges.HttpExchangeRepository;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.lang.management.ManagementFactory;
import java.lang.management.MemoryMXBean;
import java.lang.management.MemoryUsage;
import java.lang.management.ThreadInfo;
import java.lang.management.ThreadMXBean;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/admin/monitoring")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class MonitoringController {

    private final MeterRegistry meterRegistry;
    private final HttpExchangeRepository httpExchangeRepository;

    // ═══════════════════════════════════════════════════════
    //  Caches — أقصى توفير على meter iteration
    // ═══════════════════════════════════════════════════════
    // /endpoints: cache 30s (10x توفير على الـ loop الكبير)
    private volatile List<Map<String, Object>> cachedEndpoints = null;
    private volatile long cachedEndpointsAt = 0;
    private static final long ENDPOINTS_CACHE_TTL_MS = 30_000;

    // overview → httpSummary: cache 5s (الأرقام التراكمية مش بتتغير بسرعة)
    private volatile Map<String, Object> cachedHttpSummary = null;
    private volatile long cachedHttpSummaryAt = 0;
    private static final long HTTP_SUMMARY_CACHE_TTL_MS = 5_000;

    // ═══════════════════════════════════════════════════════
    //  1. Overview — CPU / Memory / Threads / Uptime
    // ═══════════════════════════════════════════════════════
    @GetMapping("/overview")
    public Map<String, Object> overview() {
        Map<String, Object> result = new HashMap<>();

        // CPU — getters خفيفة، مش محتاجة cache
        double sysCpu = safeGauge("system.cpu.usage");
        double procCpu = safeGauge("process.cpu.usage");
        int cpuCount = Runtime.getRuntime().availableProcessors();

        Map<String, Object> cpu = new HashMap<>();
        cpu.put("systemPercent", Math.round(sysCpu * 1000.0) / 10.0);
        cpu.put("processPercent", Math.round(procCpu * 1000.0) / 10.0);
        cpu.put("cores", cpuCount);
        result.put("cpu", cpu);

        // Memory — getters خفيفة
        MemoryMXBean memBean = ManagementFactory.getMemoryMXBean();
        MemoryUsage heap = memBean.getHeapMemoryUsage();
        MemoryUsage nonHeap = memBean.getNonHeapMemoryUsage();

        double heapUsedMb = heap.getUsed() / (1024.0 * 1024);
        double heapMaxMb = heap.getMax() / (1024.0 * 1024);
        double heapPct = heapMaxMb > 0 ? (heapUsedMb / heapMaxMb) * 100 : 0;

        Map<String, Object> memory = new HashMap<>();
        memory.put("heapUsedMb", Math.round(heapUsedMb * 10.0) / 10.0);
        memory.put("heapMaxMb", Math.round(heapMaxMb * 10.0) / 10.0);
        memory.put("heapCommittedMb", Math.round((heap.getCommitted() / (1024.0 * 1024)) * 10.0) / 10.0);
        memory.put("heapPercent", Math.round(heapPct * 10.0) / 10.0);
        memory.put("nonHeapUsedMb", Math.round((nonHeap.getUsed() / (1024.0 * 1024)) * 10.0) / 10.0);
        result.put("memory", memory);

        // Threads — getters خفيفة
        ThreadMXBean threadBean = ManagementFactory.getThreadMXBean();
        Map<String, Object> threads = new HashMap<>();
        threads.put("live", threadBean.getThreadCount());
        threads.put("peak", threadBean.getPeakThreadCount());
        threads.put("daemon", threadBean.getDaemonThreadCount());
        result.put("threads", threads);

        // Uptime — getter خفيف
        double uptimeSec = safeGauge("process.uptime");
        long uptime = (long) uptimeSec;
        Map<String, Object> uptimeMap = new HashMap<>();
        uptimeMap.put("seconds", uptime);
        uptimeMap.put("human", formatUptime(uptime));
        result.put("uptime", uptimeMap);

        // HTTP summary — ده الجزء الغالي (meter iteration)، فمخزّن
        result.put("http", getHttpSummary());

        result.put("timestamp", LocalDateTime.now());
        return result;
    }

    // ═══════════════════════════════════════════════════════
    //  1b. Fast — overview + dbPool مدمجين (request واحد)
    // ═══════════════════════════════════════════════════════
    @GetMapping("/fast")
    public Map<String, Object> fast() {
        Map<String, Object> result = new HashMap<>();
        result.put("overview", overview());
        result.put("dbPool", dbPool());
        return result;
    }

    // ═══════════════════════════════════════════════════════
    //  2. Top Endpoints — cache 30s
    // ═══════════════════════════════════════════════════════
    @GetMapping("/endpoints")
    public List<Map<String, Object>> topEndpoints(
            @RequestParam(defaultValue = "30") int limit) {
        List<Map<String, Object>> all = getCachedEndpoints();
        return all.stream().limit(limit).toList();
    }

    private List<Map<String, Object>> getCachedEndpoints() {
        long now = System.currentTimeMillis();
        List<Map<String, Object>> cached = cachedEndpoints;
        if (cached != null && (now - cachedEndpointsAt) < ENDPOINTS_CACHE_TTL_MS) {
            return cached;
        }
        synchronized (this) {
            cached = cachedEndpoints;
            if (cached != null
                    && (System.currentTimeMillis() - cachedEndpointsAt) < ENDPOINTS_CACHE_TTL_MS) {
                return cached;
            }
            List<Map<String, Object>> fresh = computeEndpoints();
            cachedEndpoints = fresh;
            cachedEndpointsAt = System.currentTimeMillis();
            return fresh;
        }
    }

    private List<Map<String, Object>> computeEndpoints() {
        List<Map<String, Object>> endpoints = new ArrayList<>();

        for (Meter m : meterRegistry.get("http.server.requests").meters()) {
            if (!(m instanceof Timer t)) continue;

            String uri = t.getId().getTag("uri");
            String method = t.getId().getTag("method");
            String status = t.getId().getTag("status");
            String outcome = t.getId().getTag("outcome");

            long count = t.count();
            if (count == 0) continue;

            double totalMs = t.totalTime(TimeUnit.MILLISECONDS);
            double avgMs = totalMs / count;
            double maxMs = t.max(TimeUnit.MILLISECONDS);

            Map<String, Object> e = new HashMap<>();
            e.put("uri", uri != null ? uri : "unknown");
            e.put("method", method != null ? method : "?");
            e.put("status", status != null ? status : "?");
            e.put("outcome", outcome != null ? outcome : "?");
            e.put("count", count);
            e.put("totalMs", Math.round(totalMs * 10.0) / 10.0);
            e.put("avgMs", Math.round(avgMs * 10.0) / 10.0);
            e.put("maxMs", Math.round(maxMs * 10.0) / 10.0);
            endpoints.add(e);
        }

        endpoints.sort(Comparator.comparingDouble(
                e -> -((Number) e.get("totalMs")).doubleValue()));
        return endpoints;
    }

    // ═══════════════════════════════════════════════════════
    //  2b. HTTP Summary — cache 5s (أغلى loop في /overview)
    // ═══════════════════════════════════════════════════════
    private Map<String, Object> getHttpSummary() {
        long now = System.currentTimeMillis();
        Map<String, Object> cached = cachedHttpSummary;
        if (cached != null && (now - cachedHttpSummaryAt) < HTTP_SUMMARY_CACHE_TTL_MS) {
            return cached;
        }
        synchronized (this) {
            cached = cachedHttpSummary;
            if (cached != null
                    && (System.currentTimeMillis() - cachedHttpSummaryAt) < HTTP_SUMMARY_CACHE_TTL_MS) {
                return cached;
            }

            long totalRequests = 0;
            double totalTime = 0;
            long totalErrors = 0;
            for (Meter m : meterRegistry.get("http.server.requests").meters()) {
                if (m instanceof Timer t) {
                    long c = t.count();
                    totalRequests += c;
                    totalTime += t.totalTime(TimeUnit.MILLISECONDS);
                    String status = t.getId().getTag("status");
                    if (status != null && status.startsWith("5")) {
                        totalErrors += c;
                    }
                }
            }

            Map<String, Object> http = new HashMap<>();
            http.put("totalRequests", totalRequests);
            http.put("totalErrors", totalErrors);
            http.put("errorRate", totalRequests > 0
                    ? Math.round(((double) totalErrors / totalRequests) * 1000.0) / 10.0
                    : 0);
            http.put("avgDurationMs", totalRequests > 0
                    ? Math.round((totalTime / totalRequests) * 10.0) / 10.0
                    : 0);

            cachedHttpSummary = http;
            cachedHttpSummaryAt = System.currentTimeMillis();
            return http;
        }
    }

    // ═══════════════════════════════════════════════════════
    //  3. Recent Requests
    // ═══════════════════════════════════════════════════════
    @GetMapping("/recent")
    public List<Map<String, Object>> recentRequests(
            @RequestParam(defaultValue = "30") int limit) {

        List<Map<String, Object>> result = new ArrayList<>();
        List<HttpExchange> exchanges = httpExchangeRepository.findAll();

        List<HttpExchange> recent = exchanges.stream()
                .sorted(Comparator.comparing(HttpExchange::getTimestamp).reversed())
                .limit(limit)
                .toList();

        for (HttpExchange ex : recent) {
            Map<String, Object> r = new HashMap<>();
            r.put("timestamp", LocalDateTime.ofInstant(
                    ex.getTimestamp(), ZoneId.systemDefault()));
            r.put("method", ex.getRequest().getMethod());
            r.put("uri", ex.getRequest().getUri().getPath());
            r.put("query", ex.getRequest().getUri().getQuery());
            r.put("status", ex.getResponse().getStatus());
            r.put("durationMs", ex.getTimeTaken() != null
                    ? ex.getTimeTaken().toMillis() : 0);
            r.put("remoteAddress", ex.getRequest().getRemoteAddress());
            result.add(r);
        }
        return result;
    }

    // ═══════════════════════════════════════════════════════
    //  4. Slowest Requests
    // ═══════════════════════════════════════════════════════
    @GetMapping("/slow")
    public List<Map<String, Object>> slowRequests(
            @RequestParam(defaultValue = "20") int limit) {

        return httpExchangeRepository.findAll().stream()
                .filter(ex -> ex.getTimeTaken() != null)
                .sorted(Comparator.comparing(
                        (HttpExchange ex) -> ex.getTimeTaken().toMillis()).reversed())
                .limit(limit)
                .map(ex -> {
                    Map<String, Object> r = new HashMap<>();
                    r.put("timestamp", LocalDateTime.ofInstant(
                            ex.getTimestamp(), ZoneId.systemDefault()));
                    r.put("method", ex.getRequest().getMethod());
                    r.put("uri", ex.getRequest().getUri().getPath());
                    r.put("status", ex.getResponse().getStatus());
                    r.put("durationMs", ex.getTimeTaken().toMillis());
                    return r;
                })
                .toList();
    }

    // ═══════════════════════════════════════════════════════
    //  5. DB Pool — HikariCP
    // ═══════════════════════════════════════════════════════
    @GetMapping("/db-pool")
    public Map<String, Object> dbPool() {
        Map<String, Object> pool = new HashMap<>();

        pool.put("active", (int) safeGauge("hikaricp.connections.active"));
        pool.put("idle", (int) safeGauge("hikaricp.connections.idle"));
        pool.put("pending", (int) safeGauge("hikaricp.connections.pending"));
        pool.put("max", (int) safeGauge("hikaricp.connections.max"));
        pool.put("min", (int) safeGauge("hikaricp.connections.min"));
        pool.put("total", (int) safeGauge("hikaricp.connections"));

        long timeoutCount = (long) safeGauge("hikaricp.connections.timeout");
        pool.put("timeoutCount", timeoutCount);

        return pool;
    }

    // ═══════════════════════════════════════════════════════
    //  6. Threads
    // ═══════════════════════════════════════════════════════
    @GetMapping("/threads")
    public Map<String, Object> threads(
            @RequestParam(defaultValue = "20") int limit) {

        ThreadMXBean threadBean = ManagementFactory.getThreadMXBean();
        ThreadInfo[] infos = threadBean.dumpAllThreads(false, false);

        if (!threadBean.isThreadCpuTimeSupported()) {
            Map<String, Object> empty = new HashMap<>();
            empty.put("threads", List.of());
            empty.put("total", infos.length);
            empty.put("note", "Thread CPU time غير مدعوم");
            return empty;
        }

        List<Map<String, Object>> list = new ArrayList<>();
        for (ThreadInfo info : infos) {
            long cpuNs = threadBean.getThreadCpuTime(info.getThreadId());
            if (cpuNs < 0) continue;

            Map<String, Object> t = new HashMap<>();
            t.put("threadId", info.getThreadId());
            t.put("name", info.getThreadName());
            t.put("state", info.getThreadState().name());
            t.put("cpuMs", cpuNs / 1_000_000);
            t.put("blockedCount", info.getBlockedCount());
            t.put("waitedCount", info.getWaitedCount());
            list.add(t);
        }

        list.sort(Comparator.comparingLong(
                t -> -((Number) t.get("cpuMs")).longValue()));

        Map<String, Object> result = new HashMap<>();
        result.put("threads", list.stream().limit(limit).toList());
        result.put("total", infos.length);
        return result;
    }

    // ═══════════════════════════════════════════════════════
    //  Helpers
    // ═══════════════════════════════════════════════════════
    private double safeGauge(String name) {
        try {
            var g = meterRegistry.find(name).gauge();
            return g != null ? g.value() : 0;
        } catch (Exception e) {
            return 0;
        }
    }

    private String formatUptime(long seconds) {
        long d = seconds / 86400;
        long h = (seconds % 86400) / 3600;
        long m = (seconds % 3600) / 60;
        long s = seconds % 60;
        StringBuilder sb = new StringBuilder();
        if (d > 0) sb.append(d).append("d ");
        if (h > 0) sb.append(h).append("h ");
        if (m > 0) sb.append(m).append("m ");
        sb.append(s).append("s");
        return sb.toString();
    }
}