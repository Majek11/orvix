package com.orvix.api.billing.paystack;

/** Paystack refused a request or could not be reached. The message is safe to show an administrator. */
public class PaystackException extends RuntimeException {
    private final int status;

    public PaystackException(String message, int status) {
        super(message);
        this.status = status;
    }

    public PaystackException(String message, Throwable cause) {
        super(message, cause);
        this.status = 0;
    }

    /** HTTP status from Paystack, or 0 if it could not be reached. */
    public int status() {
        return status;
    }
}
