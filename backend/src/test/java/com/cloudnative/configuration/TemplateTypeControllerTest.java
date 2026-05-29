package com.cloudnative.configuration;

import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.identity.security.RoleGuard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.nullable;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TemplateTypeController.class)
@AutoConfigureMockMvc(addFilters = false)
class TemplateTypeControllerTest {
    private static final UUID USER_ID = UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    private static final UUID TYPE_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private TemplateTypeRepository templateTypeRepository;

    @MockBean
    private ConfigurationRepository configurationRepository;

    @MockBean
    private RoleGuard roleGuard;

    @BeforeEach
    void setUp() {
        doReturn(USER_ID).when(roleGuard).requireWriterOrAdmin(nullable(AuthenticatedUser.class));
    }

    @Test
    void listsTemplateTypes() throws Exception {
        when(templateTypeRepository.findAllByOrderByNameAsc())
                .thenReturn(List.of(templateType(TYPE_ID, "db", "Database Config", "Database settings")));

        mockMvc.perform(get("/api/template-types"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(TYPE_ID.toString()))
                .andExpect(jsonPath("$[0].code").value("db"))
                .andExpect(jsonPath("$[0].name").value("Database Config"));
    }

    @Test
    void createsTemplateType() throws Exception {
        when(templateTypeRepository.existsByCode("cache")).thenReturn(false);
        when(templateTypeRepository.existsByNameIgnoreCase("Cache Config")).thenReturn(false);
        when(templateTypeRepository.save(any(TemplateType.class))).thenAnswer(invocation -> {
            TemplateType saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", TYPE_ID);
            ReflectionTestUtils.setField(saved, "createdAt", LocalDateTime.of(2026, 5, 28, 10, 0));
            return saved;
        });

        mockMvc.perform(post("/api/template-types")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "code": "cache",
                                  "name": "Cache Config",
                                  "description": "Cache settings"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(TYPE_ID.toString()))
                .andExpect(jsonPath("$.code").value("cache"))
                .andExpect(jsonPath("$.name").value("Cache Config"))
                .andExpect(jsonPath("$.description").value("Cache settings"));
    }

    @Test
    void rejectsDuplicateTemplateTypeCode() throws Exception {
        when(templateTypeRepository.existsByCode("db")).thenReturn(true);

        mockMvc.perform(post("/api/template-types")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "code": "db",
                                  "name": "Database Config",
                                  "description": "Duplicate"
                                }
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void rejectsDuplicateTemplateTypeNameOnCreate() throws Exception {
        when(templateTypeRepository.existsByCode("database")).thenReturn(false);
        when(templateTypeRepository.existsByNameIgnoreCase("Database Config")).thenReturn(true);

        mockMvc.perform(post("/api/template-types")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "code": "database",
                                  "name": "Database Config",
                                  "description": "Duplicate name"
                                }
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void updatesTemplateTypeNameAndDescriptionWithoutChangingCode() throws Exception {
        TemplateType existing = templateType(TYPE_ID, "db", "Database Config", "Database settings");
        when(templateTypeRepository.findById(TYPE_ID)).thenReturn(Optional.of(existing));
        when(templateTypeRepository.existsByNameIgnoreCaseAndIdNot("Database Defaults", TYPE_ID)).thenReturn(false);
        when(templateTypeRepository.save(any(TemplateType.class))).thenAnswer(invocation -> invocation.getArgument(0));

        mockMvc.perform(put("/api/template-types/{id}", TYPE_ID)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Database Defaults",
                                  "description": "Updated database settings"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("db"))
                .andExpect(jsonPath("$.name").value("Database Defaults"))
                .andExpect(jsonPath("$.description").value("Updated database settings"));
    }

    @Test
    void rejectsDuplicateTemplateTypeNameOnUpdate() throws Exception {
        TemplateType existing = templateType(TYPE_ID, "db", "Database Config", "Database settings");
        when(templateTypeRepository.findById(TYPE_ID)).thenReturn(Optional.of(existing));
        when(templateTypeRepository.existsByNameIgnoreCaseAndIdNot("Cache Config", TYPE_ID)).thenReturn(true);

        mockMvc.perform(put("/api/template-types/{id}", TYPE_ID)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Cache Config",
                                  "description": "Duplicate name"
                                }
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void deletesUnusedTemplateType() throws Exception {
        TemplateType existing = templateType(TYPE_ID, "cache", "Cache Config", null);
        when(templateTypeRepository.findById(TYPE_ID)).thenReturn(Optional.of(existing));
        when(configurationRepository.existsByKindAndTemplateType_IdAndDeletedAtIsNull(
                ConfigurationKind.template, TYPE_ID)).thenReturn(false);

        mockMvc.perform(delete("/api/template-types/{id}", TYPE_ID))
                .andExpect(status().isNoContent());

        verify(templateTypeRepository).delete(existing);
    }

    @Test
    void rejectsDeleteWhenTemplateTypeIsUsedByTemplate() throws Exception {
        TemplateType existing = templateType(TYPE_ID, "db", "Database Config", null);
        when(templateTypeRepository.findById(TYPE_ID)).thenReturn(Optional.of(existing));
        when(configurationRepository.existsByKindAndTemplateType_IdAndDeletedAtIsNull(
                ConfigurationKind.template, TYPE_ID)).thenReturn(true);

        mockMvc.perform(delete("/api/template-types/{id}", TYPE_ID))
                .andExpect(status().isConflict());
    }

    @Test
    void appliesRoleGuardToMutatingRequests() throws Exception {
        doThrow(new ResponseStatusException(FORBIDDEN, "writer or admin role is required"))
                .when(roleGuard).requireWriterOrAdmin(nullable(AuthenticatedUser.class));

        mockMvc.perform(post("/api/template-types")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "code": "cache",
                                  "name": "Cache Config",
                                  "description": "Cache settings"
                                }
                                """))
                .andExpect(status().isForbidden());
    }

    private TemplateType templateType(UUID id, String code, String name, String description) {
        TemplateType templateType = new TemplateType(code, name, description);
        ReflectionTestUtils.setField(templateType, "id", id);
        ReflectionTestUtils.setField(templateType, "createdAt", LocalDateTime.of(2026, 5, 28, 10, 0));
        return templateType;
    }
}
