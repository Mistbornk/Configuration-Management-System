package com.cloudnative.identity.security;

import com.cloudnative.identity.user.UserAccount;
import com.cloudnative.identity.user.UserAccountRepository;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import jakarta.servlet.FilterChain;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class JwtAuthenticationFilterTest {

    private static final UUID USER_ID = UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void fallsThroughWhenAuthorizationHeaderIsMissing() throws Exception {
        JwtTokenService tokenService = mock(JwtTokenService.class);
        UserAccountRepository userAccountRepository = mock(UserAccountRepository.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(tokenService, userAccountRepository);
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        verifyNoInteractions(tokenService, userAccountRepository);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void fallsThroughWhenBearerTokenIsBlank() throws Exception {
        JwtTokenService tokenService = mock(JwtTokenService.class);
        UserAccountRepository userAccountRepository = mock(UserAccountRepository.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(tokenService, userAccountRepository);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer   ");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        verifyNoInteractions(tokenService, userAccountRepository);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void returnsUnauthorizedWhenTokenIsInvalid() throws Exception {
        JwtTokenService tokenService = mock(JwtTokenService.class);
        UserAccountRepository userAccountRepository = mock(UserAccountRepository.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(tokenService, userAccountRepository);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer bad-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        when(tokenService.extractUserId("bad-token")).thenThrow(new JwtException("bad token"));

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getErrorMessage()).isEqualTo("Invalid or expired token");
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void returnsUnauthorizedWhenUserCannotBeLoaded() throws Exception {
        JwtTokenService tokenService = mock(JwtTokenService.class);
        UserAccountRepository userAccountRepository = mock(UserAccountRepository.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(tokenService, userAccountRepository);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer valid-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        when(tokenService.extractUserId("valid-token")).thenReturn(USER_ID);
        when(userAccountRepository.findById(USER_ID)).thenReturn(Optional.empty());

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getErrorMessage()).isEqualTo("Unauthorized");
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void returnsUnauthorizedWhenUserIsInactive() throws Exception {
        JwtTokenService tokenService = mock(JwtTokenService.class);
        UserAccountRepository userAccountRepository = mock(UserAccountRepository.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(tokenService, userAccountRepository);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer valid-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        when(tokenService.extractUserId("valid-token")).thenReturn(USER_ID);
        when(userAccountRepository.findById(USER_ID)).thenReturn(Optional.of(user("alice", false)));

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getErrorMessage()).isEqualTo("Unauthorized");
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void authenticatesActiveUserAndContinuesFilterChain() throws Exception {
        JwtTokenService tokenService = mock(JwtTokenService.class);
        UserAccountRepository userAccountRepository = mock(UserAccountRepository.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(tokenService, userAccountRepository);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer valid-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        when(tokenService.extractUserId("valid-token")).thenReturn(USER_ID);
        when(userAccountRepository.findById(USER_ID)).thenReturn(Optional.of(user("alice", true)));

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getPrincipal())
                .isEqualTo(new AuthenticatedUser(USER_ID, "alice"));
    }

    private UserAccount user(String username, boolean active) {
        UserAccount user = new UserAccount(username, "stored-hash");
        ReflectionTestUtils.setField(user, "id", USER_ID);
        ReflectionTestUtils.setField(user, "isActive", active);
        ReflectionTestUtils.setField(user, "createdAt", LocalDateTime.of(2026, 5, 6, 12, 0));
        return user;
    }
}
