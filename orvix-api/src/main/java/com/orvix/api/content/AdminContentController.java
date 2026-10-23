package com.orvix.api.content;

import com.orvix.api.common.PageResponse;
import com.orvix.api.content.TicketDtos.PublicationRequest;
import com.orvix.api.content.TicketDtos.TicketDetail;
import com.orvix.api.content.TicketDtos.TicketOptions;
import com.orvix.api.content.TicketDtos.TicketRequest;
import com.orvix.api.content.TicketDtos.TicketRow;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * The admin content editor API. ADMIN is required here and again, against the database, in the
 * services (AdminAccess). Every write is recorded in the admin audit log.
 */
@RestController
@RequestMapping("/api/v1/admin/content")
@PreAuthorize("hasRole('ADMIN')")
public class AdminContentController {

    private final AdminTicketService tickets;

    public AdminContentController(AdminTicketService tickets) {
        this.tickets = tickets;
    }

    @GetMapping("/tickets/options")
    public TicketOptions ticketOptions(@AuthenticationPrincipal String adminId) {
        return tickets.options(UUID.fromString(adminId));
    }

    @GetMapping("/tickets")
    public PageResponse<TicketRow> listTickets(@AuthenticationPrincipal String adminId,
                                               @RequestParam(required = false) String q,
                                               @RequestParam(required = false) UUID companyId,
                                               @RequestParam(required = false) String publication,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "25") int size) {
        return tickets.list(UUID.fromString(adminId), q, companyId, publication, page, size);
    }

    @GetMapping("/tickets/{ticketId}")
    public TicketDetail getTicket(@AuthenticationPrincipal String adminId, @PathVariable UUID ticketId) {
        return tickets.get(UUID.fromString(adminId), ticketId);
    }

    @PostMapping("/tickets")
    @ResponseStatus(HttpStatus.CREATED)
    public TicketDetail createTicket(@AuthenticationPrincipal String adminId, @RequestBody TicketRequest request) {
        return tickets.create(UUID.fromString(adminId), request);
    }

    @PutMapping("/tickets/{ticketId}")
    public TicketDetail updateTicket(@AuthenticationPrincipal String adminId, @PathVariable UUID ticketId,
                                     @RequestBody TicketRequest request) {
        return tickets.update(UUID.fromString(adminId), ticketId, request);
    }

    @PostMapping("/tickets/{ticketId}/publication")
    public TicketDetail setTicketPublication(@AuthenticationPrincipal String adminId, @PathVariable UUID ticketId,
                                             @RequestBody PublicationRequest request) {
        return tickets.setPublication(UUID.fromString(adminId), ticketId, request == null ? null : request.publication());
    }
}
