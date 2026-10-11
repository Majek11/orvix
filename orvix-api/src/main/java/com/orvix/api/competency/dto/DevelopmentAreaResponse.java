package com.orvix.api.competency.dto;

import java.util.List;

public record DevelopmentAreaResponse(
    List<DevelopmentAreaItem> developmentAreas,
    String recommendedFocusCategory
) {}
