package com.cloudnative;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class DatabaseMigrationTest {

    @Test
    void initialMigrationContainsConfigManagementTablesAndPartialIndexes() throws Exception {
        ClassPathResource migration = new ClassPathResource("db/migration/V1__create_config_management_schema.sql");
        String sql = migration.getContentAsString(StandardCharsets.UTF_8);

        assertThat(sql)
                .contains("CREATE TABLE configurations")
                .contains("CREATE TABLE configuration_overrides")
                .contains("CREATE TABLE rendered_configs")
                .contains("CREATE UNIQUE INDEX uq_scopes_project_level")
                .contains("WHERE site_id IS NULL AND environment_id IS NULL")
                .contains("parsed_content jsonb NOT NULL");
    }

    @Test
    void templateMigrationAddsConfigurationKind() throws Exception {
        ClassPathResource migration = new ClassPathResource("db/migration/V3__add_configuration_kind.sql");
        String sql = migration.getContentAsString(StandardCharsets.UTF_8);

        assertThat(sql)
                .contains("ADD COLUMN kind varchar(20) NOT NULL DEFAULT 'configuration'")
                .contains("CHECK (kind IN ('configuration', 'template'))")
                .contains("idx_configurations_kind_updated_at");
    }
}
