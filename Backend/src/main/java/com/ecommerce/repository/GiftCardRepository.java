package com.ecommerce.repository;

import com.ecommerce.entity.GiftCard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GiftCardRepository extends JpaRepository<GiftCard, Long> {
    Optional<GiftCard> findByCode(String code);

    boolean existsByCode(String code);

    List<GiftCard> findByOwnerEmailIgnoreCaseOrderByCreatedAtDesc(String email);

    List<GiftCard> findAllByOrderByCreatedAtDesc();
}
