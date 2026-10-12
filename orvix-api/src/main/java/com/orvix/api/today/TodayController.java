package com.orvix.api.today;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/today")
public class TodayController {

    private final TodayService todayService;

    public TodayController(TodayService todayService) {
        this.todayService = todayService;
    }

    @GetMapping
    public TodayResponse getToday() {
        String userId = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return todayService.getToday(UUID.fromString(userId));
    }
}
