"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
      });

      setProfile(updated);
      setMessage("Mentor profile & scheduling configuration updated successfully!");
    } catch (err: any) {
      setError(err.message || "Failed to save configuration.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-xs font-mono uppercase tracking-widest text-gray-400 animate-pulse">
        Loading scheduling configuration...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            Mentor Scheduling Configuration
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Connect your external Calendly calendar and manage your 1-on-1 mentorship profile.
          </p>
        </div>
        <Link
          href="/mentor/sessions"
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors self-start"
        >
          View Mentor Sessions
        </Link>
      </div>

      {message && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          ✓ {message}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-semibold text-red-800 dark:text-red-300">
          ⚠️ {error}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 p-8 space-y-8 shadow-sm">
        {/* Scheduling Connection Section */}
        <div className="space-y-4 pb-6 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                1. Connect External Scheduling Provider (Calendly)
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Paste your Calendly 30-minute session event link. Orvix uses this to offer booking to engineers.
              </p>
            </div>
            {profile?.schedulingConnected ? (
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                Connected
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                Not Connected
              </span>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-mono font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              Calendly Event URL *
            </label>
            <input
              type="url"
              placeholder="https://calendly.com/your-username/30min"
              value={calendlyUrl}
              onChange={(e) => setCalendlyUrl(e.target.value)}
              required
              className="w-full p-3 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
            />
            <p className="text-[11px] text-gray-400">
              Never paste credentials or OAuth tokens here. Only standard Calendly booking event URLs.
            </p>
          </div>
        </div>

        {/* Mentor Profile Details */}
        <div className="space-y-6 pb-6 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">
            2. Mentor Profile Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-mono font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Company / Organization
              </label>
              <input
                type="text"
                placeholder="e.g. Google, Stripe, Orvix"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full p-3 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-mono font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Engineering Role
              </label>
              <input
                type="text"
                placeholder="e.g. Staff Software Engineer"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full p-3 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-mono font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Headline
              </label>
              <input
                type="text"
                placeholder="e.g. Distributed Systems & Database Architecture Expert"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full p-3 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-mono font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Years of Experience
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={yearsExperience}
                onChange={(e) => setYearsExperience(Number(e.target.value))}
                className="w-full p-3 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-mono font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              Bio / Experience Summary
            </label>
            <textarea
              rows={4}
              placeholder="Describe your background and what topics you love mentoring engineers on..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Topics & Publishing */}
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="block text-xs font-mono font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              Select Mentoring Topics You Offer
            </label>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TOPIC_LABELS).map(([key, label]) => {
                const selected = selectedTopics.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleToggleTopic(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
                      selected
                        ? "bg-indigo-600 text-white font-bold"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200"
                    }`}
                  >
                    {selected ? "✓ " : "+ "}{label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-gray-900 dark:text-white block">
                Publish Profile to Orvix Discovery Directory
              </span>
              <span className="text-[11px] text-gray-500">
                When enabled, engineers can discover your profile and book 30-minute sessions.
              </span>
            </div>
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider transition-all disabled:opacity-50 shadow-md"
        >
          {saving ? "Saving Configuration..." : "Save Scheduling Configuration"}
        </button>
      </form>
    </div>
  );
}
