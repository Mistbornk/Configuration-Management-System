package com.cloudnative.system;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    @GetMapping
    public HealthResponse health() {
        return new HealthResponse("UP", "cloud-native-backend", Instant.now());
    }

    public record HealthResponse(
            String status,
            String service,
            Instant timestamp
    ) {
    }
}
