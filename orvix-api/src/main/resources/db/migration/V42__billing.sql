-- ============================================================
-- V42: Billing (Paystack subscriptions; paid mentor sessions follow)
-- ------------------------------------------------------------
-- billing_customers  one payment-provider customer per user (created before the first checkout,
--                    so every provider event maps back to a user by customer code).
-- subscriptions      one row per user: the Pro plan. A user has Pro while current_period_end is in
--                    the future. Provider PAYSTACK (paid) or COMP (granted by an administrator).
-- payments           every charge we know about, by provider reference (idempotent).
-- Amounts are in the currency's minor unit (kobo, cents).
-- ============================================================

CREATE TABLE billing_customers (
    user_id        UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    provider       VARCHAR(20)  NOT NULL,
    customer_code  VARCHAR(100) NOT NULL UNIQUE,
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE subscriptions (
    id                  UUID PRIMARY KEY,
    user_id             UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    plan                VARCHAR(20)  NOT NULL,
    provider            VARCHAR(20)  NOT NULL,
    status              VARCHAR(20)  NOT NULL,
    currency            VARCHAR(3),
    amount_minor        BIGINT,
    subscription_code   VARCHAR(100) UNIQUE,
    email_token         VARCHAR(100),
    current_period_end  TIMESTAMP WITH TIME ZONE,
    granted_by          UUID REFERENCES users(id) ON DELETE SET NULL,
    note                VARCHAR(500),
    version             BIGINT NOT NULL DEFAULT 0,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT ck_subscriptions_plan CHECK (plan IN ('PRO')),
    CONSTRAINT ck_subscriptions_provider CHECK (provider IN ('PAYSTACK', 'COMP')),
    CONSTRAINT ck_subscriptions_status CHECK (status IN ('ACTIVE', 'NON_RENEWING', 'PAST_DUE', 'CANCELLED'))
);

CREATE TABLE payments (
    id            UUID PRIMARY KEY,
    user_id       UUID REFERENCES users(id) ON DELETE SET NULL,
    kind          VARCHAR(20)  NOT NULL,
    provider      VARCHAR(20)  NOT NULL,
    reference     VARCHAR(100) NOT NULL UNIQUE,
    status        VARCHAR(20)  NOT NULL,
    amount_minor  BIGINT NOT NULL,
    currency      VARCHAR(3)   NOT NULL,
    description   VARCHAR(255),
    paid_at       TIMESTAMP WITH TIME ZONE,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT ck_payments_kind CHECK (kind IN ('SUBSCRIPTION', 'SESSION')),
    CONSTRAINT ck_payments_status CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'))
);

CREATE INDEX idx_payments_user_created ON payments(user_id, created_at);
CREATE INDEX idx_subscriptions_period_end ON subscriptions(current_period_end);
