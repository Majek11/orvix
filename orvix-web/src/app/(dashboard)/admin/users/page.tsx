"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, AdminNav, Pager } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api";
import { adminApi, formatDate, humanRole, ROLES, userName, type AdminUserRow, type Page } from "@/lib/adminApi";

const ROLE_ITEMS = [{ label: "All roles", value: null }, ...ROLES.map((r) => ({ label: humanRole(r), value: r }))];
type Status = "all" | "active" | "suspended" | "unverified";

export default function AdminUsersPage() {
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [role, setRole] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("all");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<Page<AdminUserRow> | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .users({ q: debouncedQ, role: role ?? undefined, status: status === "all" ? undefined : status, page })
      .then((r) => {
        if (cancelled) return;
        setResult(r);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load users.");
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQ, role, status, page]);

  const header = <PageHeader title="Users" description="Find an account to change its role, suspend it or end its sessions." />;
  if (forbidden) {
    return (
      <PageBody className="max-w-5xl">
        {header}
        <AdminForbidden />
      </PageBody>
    );
  }

  return (
    <PageBody className="max-w-5xl">
      {header}
      <AdminNav />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            placeholder="Search by name or email"
            aria-label="Search users"
            className="pl-9"
          />
        </div>
        <Select
          items={ROLE_ITEMS}
          value={role}
          onValueChange={(v) => {
            setRole(v as string | null);
            setPage(0);
          }}
        >
          <SelectTrigger className="sm:w-44" aria-label="Filter by role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {ROLE_ITEMS.map((item) => (
                <SelectItem key={item.label} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <Tabs
        value={status}
        onValueChange={(v) => {
          setStatus(v as Status);
          setPage(0);
        }}
      >
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="suspended">Suspended</TabsTrigger>
          <TabsTrigger value="unverified">Unverified</TabsTrigger>
        </TabsList>
      </Tabs>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!result ? (
        !error && <Skeleton className="h-96 w-full rounded-xl" />
      ) : result.items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No users found</EmptyTitle>
            <EmptyDescription>Try a different search or filter.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <Link href={`/admin/users/${u.id}`} className="flex flex-col hover:underline">
                        <span className="font-medium text-foreground">{userName(u)}</span>
                        <span className="type-small text-muted-foreground">{u.email}</span>
                      </Link>
                    </TableCell>
                    <TableCell>{humanRole(u.role)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {u.suspended && <Badge variant="destructive">Suspended</Badge>}
                        {!u.emailVerified && <Badge variant="outline">Unverified</Badge>}
                        {!u.suspended && u.emailVerified && <span className="type-small text-muted-foreground">Active</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">{formatDate(u.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager page={result.page} totalPages={result.totalPages} totalItems={result.totalItems} noun={["user", "users"]} onPage={setPage} />
        </div>
      )}
    </PageBody>
  );
}
