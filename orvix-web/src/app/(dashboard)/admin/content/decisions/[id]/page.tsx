"use client";

import { use } from "react";
import { DecisionEditor } from "@/components/admin/content/DecisionEditor";

export default function EditDecisionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <DecisionEditor decisionId={id} />;
}
