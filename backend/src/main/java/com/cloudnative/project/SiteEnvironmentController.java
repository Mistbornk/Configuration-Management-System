package com.cloudnative.project;

import com.cloudnative.identity.role.EnvironmentRepository;
import com.cloudnative.identity.role.SiteRepository;
import com.cloudnative.project.dto.EnvironmentResponse;
import com.cloudnative.project.dto.SiteResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class SiteEnvironmentController {
    private final SiteRepository siteRepository;
    private final EnvironmentRepository environmentRepository;

    public SiteEnvironmentController(
            SiteRepository siteRepository,
            EnvironmentRepository environmentRepository
    ) {
        this.siteRepository = siteRepository;
        this.environmentRepository = environmentRepository;
    }

    @GetMapping("/api/sites")
    public List<SiteResponse> listSites() {
        return siteRepository.findAllByOrderBySiteCodeAsc().stream()
                .map(SiteResponse::from)
                .toList();
    }

    @GetMapping("/api/environments")
    public List<EnvironmentResponse> listEnvironments() {
        return environmentRepository.findAllByOrderByEnvCodeAsc().stream()
                .map(EnvironmentResponse::from)
                .toList();
    }
}
