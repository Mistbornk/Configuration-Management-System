package com.cloudnative;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class UserAuthMigrationTest {

    @Test
    void authMigrationAddsPasswordAndLoginColumnsAndDropsEmailForUsers() throws Exception {
        ClassPathResource migration = new ClassPathResource("db/migration/V3__add_user_auth_columns.sql");
        String sql = migration.getContentAsString(StandardCharsets.UTF_8);

        assertThat(sql)
                .contains("ADD COLUMN password_hash")
                .contains("ADD COLUMN is_active")
                .contains("ADD COLUMN last_login_at")
                .contains("CREATE INDEX idx_users_username")
                .contains("DROP COLUMN IF EXISTS email");
    }
}
