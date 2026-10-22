-- ============================================================
-- V43: Paid mentor sessions
-- ------------------------------------------------------------
-- A mentor may set a price per session (naira; NULL or 0 = free). Paid bookings are charged through
-- Paystack with the mentor's payout subaccount: the mentor's share settles to their bank account
-- and Orvix's commission is taken as a flat transaction_charge on each payment.
--
-- mentor_payout_accounts   the mentor's Paystack subaccount; only the bank name, the verified
--                          account name and the last 4 digits are stored, never the full number.
-- booked_mentor_sessions   price and payment state. A paid booking is PENDING (payment AWAITING)
--                          until paid, and lapses after payment_due_by.
-- ============================================================

ALTER TABLE mentor_profiles
    ADD COLUMN IF NOT EXISTS session_price_minor BIGINT,
    ADD COLUMN IF NOT EXISTS session_currency    VARCHAR(3);

CREATE TABLE mentor_payout_accounts (
    user_id          UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    provider         VARCHAR(20)  NOT NULL,
    subaccount_code  VARCHAR(100) NOT NULL UNIQUE,
    bank_code        VARCHAR(20)  NOT NULL,
    bank_name        VARCHAR(255) NOT NULL,
    account_name     VARCHAR(255) NOT NULL,
    account_last4    VARCHAR(4)   NOT NULL,
    currency         VARCHAR(3)   NOT NULL,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE booked_mentor_sessions
    ADD COLUMN IF NOT EXISTS price_minor       BIGINT,
    ADD COLUMN IF NOT EXISTS currency          VARCHAR(3),
    ADD COLUMN IF NOT EXISTS payment_status    VARCHAR(20) NOT NULL DEFAULT 'NONE',
    ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(100),
    ADD COLUMN IF NOT EXISTS payment_url       VARCHAR(500),
    ADD COLUMN IF NOT EXISTS payment_due_by    TIMESTAMP WITH TIME ZONE;

ALTER TABLE booked_mentor_sessions
    ADD CONSTRAINT ck_booked_sessions_payment_status
        CHECK (payment_status IN ('NONE', 'AWAITING', 'PAID', 'REFUNDED', 'REFUND_FAILED', 'EXPIRED'));

CREATE INDEX IF NOT EXISTS idx_booked_sessions_awaiting ON booked_mentor_sessions(payment_status, payment_due_by);

ALTER TABLE payments
    ADD COLUMN IF NOT EXISTS booked_session_id UUID REFERENCES booked_mentor_sessions(id) ON DELETE SET NULL;
