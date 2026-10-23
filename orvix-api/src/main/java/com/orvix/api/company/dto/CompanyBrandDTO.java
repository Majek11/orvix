package com.orvix.api.company.dto;

import com.orvix.api.simulation.company.entity.Company;

import java.util.Arrays;
import java.util.List;

/** A company's brand and profile, shown wherever engineers meet the company. */
public record CompanyBrandDTO(
    String tagline,
    String brandColor,
    String headquarters,
    Integer foundedYear,
    String employeeCount,
    String stage,
    String customers,
    List<String> techStack,
    List<String> values
) {
    public static CompanyBrandDTO of(Company c) {
        return new CompanyBrandDTO(c.getTagline(), c.getBrandColor(), c.getHeadquarters(), c.getFoundedYear(),
                c.getEmployeeCount(), c.getStage(), c.getCustomers(), split(c.getTechStack(), ","), split(c.getCompanyValues(), "\n"));
    }

    private static List<String> split(String value, String separator) {
        if (value == null || value.isBlank()) return List.of();
        return Arrays.stream(value.split(separator)).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }
}
