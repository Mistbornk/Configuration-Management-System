package com.cloudnative.config;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.Map;

@RestControllerAdvice
public class ConflictHandler {
    private static final Logger log = LoggerFactory.getLogger(ConflictHandler.class);

    @ExceptionHandler({OptimisticLockingFailureException.class, PessimisticLockingFailureException.class})
    @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String, String> conflict(RuntimeException exception) {
        return Map.of("message", "The configuration changed concurrently. Reload and try again.");
    }

    /** Services check the expected cases first; this covers races. Constraint details stay in the log. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String, String> constraintViolation(DataIntegrityViolationException exception) {
        log.warn("Request rejected by a database constraint", exception);
        return Map.of("message", "The request conflicts with existing data. Reload and try again.");
    }
}
