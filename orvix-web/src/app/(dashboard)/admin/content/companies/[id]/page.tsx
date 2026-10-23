"use client";

import { use } from "react";
import { CompanyEditor } from "@/components/admin/content/CompanyEditor";

export default function EditCompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <CompanyEditor companyId={id} />;
}
