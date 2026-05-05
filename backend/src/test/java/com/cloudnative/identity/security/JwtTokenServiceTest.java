package com.cloudnative.identity.security;

import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class JwtTokenServiceTest {

    @Test
    void generatesAndParsesTokenSubject() {
        JwtTokenService tokenService = new JwtTokenService(
                "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
                3600
        );

        UUID userId = UUID.fromString("11111111-1111-1111-1111-111111111111");
        String token = tokenService.generateToken(userId, "alice");

        assertThat(tokenService.extractUserId(token)).isEqualTo(userId);
    }
}
