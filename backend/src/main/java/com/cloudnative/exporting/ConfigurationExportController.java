package com.cloudnative.exporting;

import com.cloudnative.exporting.dto.ExportPreviewResponse;
import com.cloudnative.exporting.dto.ExportRequest;
import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/exports")
public class ConfigurationExportController {
    private final ConfigurationExportService exportService;

    public ConfigurationExportController(ConfigurationExportService exportService) {
        this.exportService = exportService;
    }

    @PostMapping("/preview")
    public ExportPreviewResponse preview(@Valid @RequestBody ExportRequest request) {
        return exportService.preview(request);
    }

    @PostMapping("/download")
    public ResponseEntity<byte[]> download(@Valid @RequestBody ExportRequest request) {
        ExportPreviewResponse preview = exportService.preview(request);
        byte[] body = preview.content().getBytes(StandardCharsets.UTF_8);

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(preview.format().mediaType()))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(preview.filename(), StandardCharsets.UTF_8)
                                .build()
                                .toString()
                )
                .body(body);
    }
}
