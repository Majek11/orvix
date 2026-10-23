"use client";

import { use } from "react";
import { IncidentEditor } from "@/components/admin/content/IncidentEditor";

export default function EditIncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <IncidentEditor incidentId={id} />;
}
