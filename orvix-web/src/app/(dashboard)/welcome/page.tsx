import { redirect } from "next/navigation";

// Overview was replaced by Today; keep old links and bookmarks working.
export default function WelcomeRedirect() {
  redirect("/today");
}
