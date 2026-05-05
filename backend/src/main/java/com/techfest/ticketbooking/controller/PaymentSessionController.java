package com.techfest.ticketbooking.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * PaymentSessionController — handles lightweight in-memory UPI payment sessions.
 *
 * Flow:
 *  1. Desktop generates a sessionId and shows a QR linking to /mobile-pay?s=SESSION_ID
 *  2. Desktop polls GET /pay-status/{sessionId} every 2 seconds
 *  3. Mobile opens the link, clicks "Payment Done"
 *  4. Mobile calls POST /pay-confirm/{sessionId}
 *  5. Desktop detects {paid:true} and proceeds with booking
 */
@RestController
@CrossOrigin(origins = "*")   // allow all origins so phone can reach laptop IP
public class PaymentSessionController {

    // Simple in-memory store: sessionId → paid
    private static final Map<String, Boolean> sessions = new ConcurrentHashMap<>();

    /** Mobile calls this after user confirms payment */
    @PostMapping("/pay-confirm/{sessionId}")
    public ResponseEntity<Map<String, Object>> confirm(@PathVariable String sessionId) {
        sessions.put(sessionId, true);
        return ResponseEntity.ok(Map.of("success", true, "message", "Payment confirmed"));
    }

    /** Desktop polls this every 2 seconds */
    @GetMapping("/pay-status/{sessionId}")
    public ResponseEntity<Map<String, Object>> status(@PathVariable String sessionId) {
        boolean paid = sessions.getOrDefault(sessionId, false);
        return ResponseEntity.ok(Map.of("paid", paid));
    }

    /** Clean up session after booking is done (optional) */
    @DeleteMapping("/pay-session/{sessionId}")
    public ResponseEntity<Map<String, Object>> cleanup(@PathVariable String sessionId) {
        sessions.remove(sessionId);
        return ResponseEntity.ok(Map.of("success", true));
    }
}
