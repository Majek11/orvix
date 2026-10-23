import { Badge } from "@/components/ui/badge";
import { PUBLICATION_LABEL, type Publication } from "@/lib/contentApi";

/** Published = live for engineers; Draft = only admins see it; Archived = hidden, but in-progress work can finish. */
export function PublicationBadge({ publication }: { publication: Publication }) {
  const variant = publication === "PUBLISHED" ? "success" : publication === "DRAFT" ? "alert" : "outline";
  return <Badge variant={variant}>{PUBLICATION_LABEL[publication]}</Badge>;
}
