"use client";

import { use } from "react";
import { ScenarioEditor } from "@/components/admin/content/ScenarioEditor";

export default function EditScenarioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ScenarioEditor scenarioId={id} />;
}
