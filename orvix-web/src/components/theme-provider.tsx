"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Client wrapper around next-themes so the server-rendered root layout can stay a server component.
 * The token system in globals.css already defines `.dark` variables, so enabling the class strategy
 * lights up dark mode with no per-component changes.
 */
export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}
