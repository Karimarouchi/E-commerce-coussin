package com.ecommerce.repository;

import com.ecommerce.entity.StoreCreditTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StoreCreditTransactionRepository extends JpaRepository<StoreCreditTransaction, Long> {
    List<StoreCreditTransaction> findTop50ByEmailOrderByCreatedAtDesc(String email);

    Optional<StoreCreditTransaction> findFirstByReferenceAndTypeOrderByIdDesc(String reference, String type);
}
