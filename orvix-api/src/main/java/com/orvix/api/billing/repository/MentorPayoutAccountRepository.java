package com.orvix.api.billing.repository;

import com.orvix.api.billing.entity.MentorPayoutAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface MentorPayoutAccountRepository extends JpaRepository<MentorPayoutAccount, UUID> {
}
