package com.cloudnative.system;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Instant;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Profile("demo")
@RestController
@RequestMapping("/api/system")
public class SystemInstanceController {

    private final String port;

    public SystemInstanceController(@Value("${server.port}") String port) {
        this.port = port;
    }

    @GetMapping("/instance")
    public Map<String, String> instance() {
        String hostname = hostname();

        return Map.of(
                "instanceId", hostname,
                "hostname", hostname,
                "port", port,
                "timestamp", Instant.now().toString()
        );
    }

    private String hostname() {
        try {
            return InetAddress.getLocalHost().getHostName();
        } catch (UnknownHostException exception) {
            return "unknown";
        }
    }
}
