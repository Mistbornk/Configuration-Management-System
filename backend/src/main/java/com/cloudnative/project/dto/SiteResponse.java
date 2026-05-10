package com.cloudnative.project.dto;

import com.cloudnative.identity.role.Site;

import java.util.UUID;

public record SiteResponse(UUID id, String siteCode, String siteName) {
    public static SiteResponse from(Site site) {
        return new SiteResponse(site.getId(), site.getSiteCode(), site.getSiteName());
    }
}
