"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, Plus } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { MentorPayoutCard } from "@/components/billing/MentorPayoutCard";
import type { PayoutStatus } from "@/lib/billingApi";
import {
  fetchMyMentorProfile,
  updateMentorProfile,
  connectScheduling,
  HumanMentor,
  TOPIC_LABELS,
} from "@/lib/mentorshipApi";

export default function MentorSchedulingConfigPage() {
  const [profile, setProfile] = useState<HumanMentor | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form Fields
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [yearsExperience, setYearsExperience] = useState(5);
  const [calendlyUrl, setCalendlyUrl] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [priceNaira, setPriceNaira] = useState("0");
  const [payout, setPayout] = useState<PayoutStatus | null>(null);
  const onPayoutChange = useCallback((s: PayoutStatus) => setPayout(s), []);
  const price = Number(priceNaira) || 0;

  useEffect(() => {
    fetchMyMentorProfile()
      .then((data) => {
        setProfile(data);
        setHeadline(data.headline || "");
        setBio(data.bio || "");
        setCompany(data.company || "");
        setRole(data.role || "");
        setYearsExperience(data.yearsExperience || 5);
        setCalendlyUrl(data.calendlyUrl || "");
        setIsPublished(data.isPublished || false);
        setSelectedTopics(data.expertise || ["SYSTEM_DESIGN", "ARCHITECTURE"]);
        setPriceNaira(String(data.sessionPriceMinor ? data.sessionPriceMinor / 100 : 0));
      })
      .catch((err) => setError(err.message || "Failed to load mentor profile."))
      .finally(() => setLoading(false));
  }, []);

  const handleToggleTopic = (topicKey: string) => {
    if (selectedTopics.includes(topicKey)) {
      setSelectedTopics(selectedTopics.filter((t) => t !== topicKey));
    } else {
      setSelectedTopics([...selectedTopics, topicKey]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      if (calendlyUrl && calendlyUrl.trim().length > 0) {
        await connectScheduling({ calendlyUrl: calendlyUrl.trim() });
      }

      const updated = await updateMentorProfile({
        headline,
        bio,
        company,
        role,
        yearsExperience: Number(yearsExperience),
        isPublished,
        topics: selectedTopics,
        ...(payout?.enabled ? { sessionPriceNaira: price } : {}),
      });

      setProfile(updated);
      setMessage("Your mentor profile and scheduling are saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save configuration.");
    } finally {
      setSaving(false);
    }
  };

  const header = (
    <PageHeader
      title="Mentor hub"
      description="Connect your Calendly calendar and manage the profile engineers see when they book you."
      actions={
        <Link href="/mentor/sessions" className={cn(buttonVariants({ variant: "outline" }))}>
          Your mentor sessions
        </Link>
      }
    />
  );

  if (loading) {
    return (
      <PageBody className="max-w-4xl">
        {header}
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </PageBody>
    );
  }

  const approval = profile?.approvalStatus ?? "PENDING";
  const approvalCopy: Record<string, { title: string; body: string; variant?: "destructive" }> = {
    PENDING: {
      title: "Pending review",
      body: "An Orvix administrator reviews every mentor profile before engineers can find or book it. Changing your headline, company, role, experience or scheduling link sends an approved profile back for review.",
    },
    APPROVED: { title: "Approved", body: "Your profile is approved. While it is published, engineers can find and book you." },
    REJECTED: {
      title: "Not approved",
      body: "Update your profile and save it to submit it for review again.",
      variant: "destructive",
    },
    SUSPENDED: {
      title: "Suspended",
      body: "An administrator has suspended your profile. Engineers cannot find or book you. Contact us if you think this is a mistake.",
      variant: "destructive",
    },
  };

  return (
    <PageBody className="max-w-4xl">
      {header}

      <Alert variant={approvalCopy[approval].variant}>
        <AlertTitle className="flex items-center gap-2">
          Profile status
          <Badge variant={approval === "APPROVED" ? "success" : approval === "PENDING" ? "secondary" : "alert"}>
            {approvalCopy[approval].title}
          </Badge>
        </AlertTitle>
        <AlertDescription className="flex flex-col gap-1">
          <span>{approvalCopy[approval].body}</span>
          {profile?.reviewNote && approval !== "APPROVED" && (
            <span>Note from the reviewer: &ldquo;{profile.reviewNote}&rdquo;</span>
          )}
        </AlertDescription>
      </Alert>

      {message && (
        <Alert>
          <CheckCircle2 />
          <AlertTitle>Saved</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Couldn&apos;t save</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSave} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Scheduling</CardTitle>
            <CardDescription>Paste the Calendly event link engineers should book. Orvix uses it to offer your available times.</CardDescription>
            <CardAction>
              <Badge variant={profile?.schedulingConnected ? "success" : "alert"}>
                {profile?.schedulingConnected ? "Connected" : "Not connected"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <Field>
              <FieldLabel htmlFor="calendlyUrl">Calendly event URL</FieldLabel>
              <Input
                id="calendlyUrl"
                type="url"
                placeholder="https://calendly.com/your-username/30min"
                value={calendlyUrl}
                onChange={(e) => setCalendlyUrl(e.target.value)}
                required
                className="font-mono"
              />
              <FieldDescription>Only a standard Calendly booking link. Never paste passwords or tokens here.</FieldDescription>
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>What engineers see on your mentor page.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="company">Company</FieldLabel>
                  <Input id="company" type="text" placeholder="Where you work" value={company} onChange={(e) => setCompany(e.target.value)} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="role">Role</FieldLabel>
                  <Input id="role" type="text" placeholder="Staff software engineer" value={role} onChange={(e) => setRole(e.target.value)} />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="headline">Headline</FieldLabel>
                  <Input
                    id="headline"
                    type="text"
                    placeholder="Distributed systems and databases"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="years">Years of experience</FieldLabel>
                  <Input
                    id="years"
                    type="number"
                    min={0}
                    max={50}
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(Number(e.target.value))}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="bio">Bio</FieldLabel>
                <Textarea
                  id="bio"
                  rows={4}
                  placeholder="Your background and the topics you enjoy mentoring on"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </Field>
              <FieldSet>
                <FieldLegend>Topics you mentor on</FieldLegend>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(TOPIC_LABELS).map(([key, label]) => {
                    const selected = selectedTopics.includes(key);
                    return (
                      <Button
                        key={key}
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        aria-pressed={selected}
                        onClick={() => handleToggleTopic(key)}
                      >
                        {selected ? <Check data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
                        {label}
                      </Button>
                    );
                  })}
                </div>
              </FieldSet>
            </FieldGroup>
          </CardContent>
        </Card>

        {payout?.enabled && (
          <Card>
            <CardHeader>
              <CardTitle>Price</CardTitle>
              <CardDescription>What engineers pay for one session with you. Leave it at 0 to keep sessions free.</CardDescription>
            </CardHeader>
            <CardContent>
              <Field>
                <FieldLabel htmlFor="price">Price per session (₦)</FieldLabel>
                <Input
                  id="price"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={500}
                  value={priceNaira}
                  onChange={(e) => setPriceNaira(e.target.value)}
                  className="sm:max-w-48"
                />
                <FieldDescription>
                  {price > 0
                    ? `Between ₦1,000 and ₦1,000,000. You receive ₦${Math.round((price * payout.mentorSharePercent) / 100).toLocaleString()} per session.`
                    : "Free sessions."}
                </FieldDescription>
              </Field>
              {price > 0 && !payout.account && (
                <Alert className="mt-4">
                  <AlertTitle>Add a payout account</AlertTitle>
                  <AlertDescription>Engineers can book paid sessions only once you&apos;ve added the bank account below.</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent>
            <Field orientation="horizontal">
              <input
                id="isPublished"
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary"
              />
              <div className="flex flex-col gap-1">
                <FieldLabel htmlFor="isPublished">Publish my profile</FieldLabel>
                <FieldDescription>When on and approved by an administrator, engineers can find your profile and book sessions with you.</FieldDescription>
              </div>
            </Field>
          </CardContent>
        </Card>

        <Button type="submit" size="lg" disabled={saving} className="self-end">
          {saving && <Spinner data-icon="inline-start" />}
          {saving ? "Saving" : "Save changes"}
        </Button>
      </form>

      <MentorPayoutCard onChange={onPayoutChange} />
    </PageBody>
  );
}
