"use client";

import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { billingApi, type PayoutStatus } from "@/lib/billingApi";

/** Where a mentor's share of paid sessions is paid: a Nigerian bank account, verified with the bank. */
export function MentorPayoutCard({ onChange }: { onChange?: (status: PayoutStatus) => void }) {
  const [status, setStatus] = useState<PayoutStatus | null>(null);
  const [banks, setBanks] = useState<{ label: string; value: string }[]>([]);
  const [editing, setEditing] = useState(false);
  const [bankCode, setBankCode] = useState<string | null>(null);
  const [accountNumber, setAccountNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    billingApi
      .payout()
      .then((s) => {
        setStatus(s);
        onChange?.(s);
        if (s.enabled) {
          billingApi
            .banks()
            .then((b) => setBanks(b.map((x) => ({ label: x.name, value: x.code }))))
            .catch(() => setError("Couldn't load the list of banks."));
        }
      })
      .catch(() => setStatus(null));
  }, [onChange]);

  if (!status) return null;
  if (!status.enabled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Payouts</CardTitle>
          <CardDescription>Paid sessions aren&apos;t available yet. Your sessions are free to book for now.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const save = async () => {
    if (!bankCode) return;
    setSaving(true);
    setError(null);
    try {
      const next = await billingApi.setupPayout(bankCode, accountNumber);
      setStatus(next);
      onChange?.(next);
      setEditing(false);
      setAccountNumber("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the account.");
    } finally {
      setSaving(false);
    }
  };

  const account = status.account;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Payouts</CardTitle>
        <CardDescription>
          You receive {status.mentorSharePercent}% of each paid session, settled by Paystack to your bank account. Orvix keeps{" "}
          {100 - status.mentorSharePercent}%.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {account && !editing ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="type-body font-medium">{account.accountName}</span>
              <span className="type-small text-muted-foreground">
                {account.bankName} · ending {account.accountLast4}
              </span>
            </div>
            <Button variant="outline" onClick={() => setEditing(true)}>
              Change account
            </Button>
          </div>
        ) : (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="payout-bank">Bank</FieldLabel>
              <Select items={banks} value={bankCode} onValueChange={(v) => setBankCode(v as string)}>
                <SelectTrigger id="payout-bank">
                  <SelectValue placeholder="Choose your bank" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {banks.map((b) => (
                      <SelectItem key={b.value} value={b.value}>
                        {b.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="payout-account">Account number</FieldLabel>
              <Input
                id="payout-account"
                inputMode="numeric"
                autoComplete="off"
                maxLength={10}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
              />
              <FieldDescription>
                10 digits. We check the name with your bank and keep only the last four digits.
              </FieldDescription>
            </Field>
            <div className="flex gap-2">
              <Button onClick={save} disabled={saving || !bankCode || accountNumber.length !== 10}>
                {saving && <Spinner data-icon="inline-start" />}
                Verify and save
              </Button>
              {account && (
                <Button variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
                  Cancel
                </Button>
              )}
            </div>
          </FieldGroup>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
