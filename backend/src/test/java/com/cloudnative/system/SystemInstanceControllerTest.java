package com.cloudnative.system;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(SystemInstanceController.class)
@ActiveProfiles("demo")
@AutoConfigureMockMvc(addFilters = false)
class SystemInstanceControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void returnsCurrentInstanceMetadata() throws Exception {
        mockMvc.perform(get("/api/system/instance"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.instanceId").isString())
                .andExpect(jsonPath("$.hostname").isString())
                .andExpect(jsonPath("$.port").isString())
                .andExpect(jsonPath("$.timestamp").isString());
    }
}
