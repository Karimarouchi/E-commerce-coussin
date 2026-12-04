package com.ecommerce.repository;

import com.ecommerce.entity.StoreCreditAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StoreCreditAccountRepository extends JpaRepository<StoreCreditAccount, Long> {
    Optional<StoreCreditAccount> findByEmail(String email);
}
