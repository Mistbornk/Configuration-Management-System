package com.cloudnative.configuration;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TemplateTypeRepository extends JpaRepository<TemplateType, UUID> {
    boolean existsByCode(String code);

    Optional<TemplateType> findByCode(String code);

    List<TemplateType> findAllByOrderByNameAsc();
}
