package com.orvix.api.exception;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    private HttpServletRequest request() {
        HttpServletRequest req = mock(HttpServletRequest.class);
        when(req.getRequestURI()).thenReturn("/api/v1/sessions/x/workspace/private-notes");
        return req;
    }

    @Test
    void responseStatusExceptionKeepsItsStatus_notMaskedAs500() {
        ResponseStatusException ex = new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        ResponseEntity<StandardErrorResponse> resp = handler.handleResponseStatus(ex, request());
        assertThat(resp.getStatusCode().value()).isEqualTo(403);
        assertThat(resp.getBody().status()).isEqualTo(403);
        assertThat(resp.getBody().message()).isEqualTo("Access denied");
    }

    @Test
    void notFoundResponseStatusMapsTo404() {
        ResponseStatusException ex = new ResponseStatusException(HttpStatus.NOT_FOUND, "Mentorship session not found");
        ResponseEntity<StandardErrorResponse> resp = handler.handleResponseStatus(ex, request());
        assertThat(resp.getStatusCode().value()).isEqualTo(404);
    }

    @Test
    void dataIntegrityViolationMapsTo409NotLeakingSql() {
        ResponseEntity<StandardErrorResponse> resp = handler.handleDataIntegrity(
                new org.springframework.dao.DataIntegrityViolationException(
                        "duplicate key value violates unique constraint \"uq_submissions_user_experience\""),
                request());
        assertThat(resp.getStatusCode().value()).isEqualTo(409);
        assertThat(resp.getBody().message()).doesNotContain("uq_submissions_user_experience");
        assertThat(resp.getBody().message()).doesNotContain("constraint");
    }

    @Test
    void genericExceptionDoesNotLeakInternalMessage() {
        ResponseEntity<StandardErrorResponse> resp =
                handler.handleGenericException(new RuntimeException("SQL: column secret_hash does not exist"), request());
        assertThat(resp.getStatusCode().value()).isEqualTo(500);
        assertThat(resp.getBody().message()).doesNotContain("secret_hash");
    }
}
