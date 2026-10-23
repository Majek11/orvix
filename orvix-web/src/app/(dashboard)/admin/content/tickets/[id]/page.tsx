"use client";

import { use } from "react";
import { TicketEditor } from "@/components/admin/content/TicketEditor";

export default function EditTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <TicketEditor ticketId={id} />;
}
