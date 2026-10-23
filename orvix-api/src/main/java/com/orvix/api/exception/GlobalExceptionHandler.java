package com.orvix.api.exception;

import com.orvix.api.identity.exception.IdentityException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.HashMap;
import java.util.Map;

@ControllerAdvice
public class GlobalExceptionHandler {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(com.orvix.api.identity.exception.EmailNotVerifiedException.class)
    public ResponseEntity<StandardErrorResponse> handleEmailNotVerified(com.orvix.api.identity.exception.EmailNotVerifiedException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(new StandardErrorResponse(
                HttpStatus.FORBIDDEN.value(), HttpStatus.FORBIDDEN.getReasonPhrase(), ex.getMessage(),
                request.getRequestURI(), java.time.LocalDateTime.now(), "EMAIL_NOT_VERIFIED"));
    }

    @ExceptionHandler(com.orvix.api.identity.exception.AccountSuspendedException.class)
    public ResponseEntity<StandardErrorResponse> handleAccountSuspended(com.orvix.api.identity.exception.AccountSuspendedException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(new StandardErrorResponse(
                HttpStatus.FORBIDDEN.value(), HttpStatus.FORBIDDEN.getReasonPhrase(), ex.getMessage(),
                request.getRequestURI(), java.time.LocalDateTime.now(), "ACCOUNT_SUSPENDED"));
    }

    @ExceptionHandler(com.orvix.api.billing.service.PlanRequiredException.class)
    public ResponseEntity<StandardErrorResponse> handlePlanRequired(com.orvix.api.billing.service.PlanRequiredException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.PAYMENT_REQUIRED).body(new StandardErrorResponse(
                HttpStatus.PAYMENT_REQUIRED.value(), HttpStatus.PAYMENT_REQUIRED.getReasonPhrase(), ex.getMessage(),
                request.getRequestURI(), java.time.LocalDateTime.now(), "PLAN_REQUIRED"));
    }

    @ExceptionHandler(com.orvix.api.starter.StarterException.class)
    public ResponseEntity<StandardErrorResponse> handleStarter(com.orvix.api.starter.StarterException ex, HttpServletRequest request) {
        return ResponseEntity.status(ex.status()).body(new StandardErrorResponse(
                ex.status().value(), ex.status().getReasonPhrase(), ex.getMessage(),
                request.getRequestURI(), java.time.LocalDateTime.now(), ex.code()));
    }

    @ExceptionHandler(IdentityException.class)
    public ResponseEntity<StandardErrorResponse> handleIdentityException(IdentityException ex, HttpServletRequest request) {
        StandardErrorResponse response = new StandardErrorResponse(
                HttpStatus.BAD_REQUEST.value(),
                HttpStatus.BAD_REQUEST.getReasonPhrase(),
                ex.getMessage(),
                request.getRequestURI()
        );
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(response);
    }

    @ExceptionHandler({IllegalArgumentException.class, IllegalStateException.class})
    public ResponseEntity<StandardErrorResponse> handleClientExceptions(RuntimeException ex, HttpServletRequest request) {
        StandardErrorResponse response = new StandardErrorResponse(
                HttpStatus.BAD_REQUEST.value(),
                HttpStatus.BAD_REQUEST.getReasonPhrase(),
                ex.getMessage(),
                request.getRequestURI()
        );
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(response);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<StandardErrorResponse> handleValidationExceptions(MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, String> errors = new HashMap<>();
        ex.getBindingResult().getAllErrors().forEach((error) -> {
            String fieldName = ((FieldError) error).getField();
            String errorMessage = error.getDefaultMessage();
            errors.put(fieldName, errorMessage);
        });
        
        StandardErrorResponse response = new StandardErrorResponse(
                HttpStatus.BAD_REQUEST.value(),
                HttpStatus.BAD_REQUEST.getReasonPhrase(),
                "Validation failed: " + errors.toString(),
                request.getRequestURI()
        );
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(response);
    }
    
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<StandardErrorResponse> handleAccessDeniedException(AccessDeniedException ex, HttpServletRequest request) {
        StandardErrorResponse response = new StandardErrorResponse(
                HttpStatus.FORBIDDEN.value(),
                HttpStatus.FORBIDDEN.getReasonPhrase(),
                "You don't have permission to perform this action.",
                request.getRequestURI()
        );
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(response);
    }

    @ExceptionHandler(SecurityException.class)
    public ResponseEntity<StandardErrorResponse> handleSecurityException(SecurityException ex, HttpServletRequest request) {
        StandardErrorResponse response = new StandardErrorResponse(
                HttpStatus.FORBIDDEN.value(),
                HttpStatus.FORBIDDEN.getReasonPhrase(),
                ex.getMessage(),
                request.getRequestURI()
        );
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(response);
    }
    
    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<StandardErrorResponse> handleAuthenticationException(AuthenticationException ex, HttpServletRequest request) {
        StandardErrorResponse response = new StandardErrorResponse(
                HttpStatus.UNAUTHORIZED.value(),
                HttpStatus.UNAUTHORIZED.getReasonPhrase(),
                "Authentication required.",
                request.getRequestURI()
        );
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(response);
    }

    /**
     * Honours the status carried by a ResponseStatusException (e.g. the session workspace layer
     * throws 403/404 explicitly). Without this handler the catch-all below turned every such
     * exception into a 500, masking authorization denials as server errors.
     */
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<StandardErrorResponse> handleResponseStatus(ResponseStatusException ex, HttpServletRequest request) {
        HttpStatus status = HttpStatus.resolve(ex.getStatusCode().value());
        if (status == null) status = HttpStatus.INTERNAL_SERVER_ERROR;
        String message = ex.getReason() != null ? ex.getReason() : status.getReasonPhrase();
        StandardErrorResponse response = new StandardErrorResponse(
                status.value(), status.getReasonPhrase(), message, request.getRequestURI());
        return ResponseEntity.status(status).body(response);
    }

    /**
     * A unique/foreign-key constraint tripped (e.g. a concurrent duplicate submission that lost the
     * race). Return a clean 409 rather than a 500, and never echo the SQL/constraint internals.
     */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<StandardErrorResponse> handleDataIntegrity(DataIntegrityViolationException ex, HttpServletRequest request) {
        return simple(HttpStatus.CONFLICT, "This action conflicts with existing data and was not completed.", request);
    }

    /** The media provider is unreachable or refused a call; the message is user-safe. */
    @ExceptionHandler(com.orvix.api.mentorship.service.MeetProviderException.class)
    public ResponseEntity<StandardErrorResponse> handleMeetProvider(com.orvix.api.mentorship.service.MeetProviderException ex, HttpServletRequest request) {
        return simple(HttpStatus.BAD_GATEWAY, ex.getMessage(), request);
    }

    /** Two requests changed the same row concurrently (@Version); the loser should retry. */
    @ExceptionHandler(org.springframework.orm.ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<StandardErrorResponse> handleOptimisticLock(org.springframework.orm.ObjectOptimisticLockingFailureException ex, HttpServletRequest request) {
        return simple(HttpStatus.CONFLICT, "This was changed by someone else at the same time. Please try again.", request);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<StandardErrorResponse> handleNotFound(NoResourceFoundException ex, HttpServletRequest request) {
        return simple(HttpStatus.NOT_FOUND, "The requested resource was not found.", request);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<StandardErrorResponse> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex, HttpServletRequest request) {
        return simple(HttpStatus.METHOD_NOT_ALLOWED, "HTTP method not supported for this endpoint.", request);
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<StandardErrorResponse> handleMediaType(HttpMediaTypeNotSupportedException ex, HttpServletRequest request) {
        return simple(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Unsupported content type.", request);
    }

    /** Malformed JSON body or unparseable enum values — never echo the parser's internal message. */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<StandardErrorResponse> handleUnreadable(HttpMessageNotReadableException ex, HttpServletRequest request) {
        return simple(HttpStatus.BAD_REQUEST, "Malformed or unreadable request body.", request);
    }

    @ExceptionHandler(MissingRequestHeaderException.class)
    public ResponseEntity<StandardErrorResponse> handleMissingHeader(MissingRequestHeaderException ex, HttpServletRequest request) {
        return simple(HttpStatus.BAD_REQUEST, "A required request header is missing.", request);
    }

    /** e.g. a non-UUID path variable — return a generic message rather than "Invalid UUID string: ...". */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<StandardErrorResponse> handleTypeMismatch(MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        return simple(HttpStatus.BAD_REQUEST, "A request parameter has an invalid format.", request);
    }

    private ResponseEntity<StandardErrorResponse> simple(HttpStatus status, String message, HttpServletRequest request) {
        return ResponseEntity.status(status).body(new StandardErrorResponse(
                status.value(), status.getReasonPhrase(), message, request.getRequestURI()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<StandardErrorResponse> handleGenericException(Exception ex, HttpServletRequest request) {
        Throwable rootCause = ex;
        while (rootCause.getCause() != null && rootCause.getCause() != rootCause) {
            rootCause = rootCause.getCause();
        }

        if (rootCause instanceof AccessDeniedException accessDeniedEx) {
            return handleAccessDeniedException(accessDeniedEx, request);
        }
        if (rootCause instanceof IllegalArgumentException || rootCause instanceof IllegalStateException) {
            return handleClientExceptions((RuntimeException) rootCause, request);
        }

        log.error("Unhandled exception on {} {}", request.getMethod(), request.getRequestURI(), ex);
        // Never expose sensitive server errors to users directly
        StandardErrorResponse response = new StandardErrorResponse(
                HttpStatus.INTERNAL_SERVER_ERROR.value(),
                HttpStatus.INTERNAL_SERVER_ERROR.getReasonPhrase(),
                "An unexpected internal error occurred.",
                request.getRequestURI()
        );
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(response);
    }
}
