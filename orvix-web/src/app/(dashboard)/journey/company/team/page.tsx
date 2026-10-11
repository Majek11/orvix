"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface TeamDetail {
  id: string;
  name: string;
  description: string;
  responsibilities: string;
  currentInitiative: string;
}

interface Initiative {
  id: string;
  title: string;
  description: string;
  status: string;
}

export default function TeamPage() {
  const [team, setTeam] = useState<TeamDetail | null>(null);
  const [allTeams, setAllTeams] = useState<TeamDetail[]>([]);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    Promise.all([
      fetchWithAuth("/company/team"),
      fetchWithAuth("/company/teams"),
      fetchWithAuth("/company/initiatives"),
    ])
      .then(([myTeam, teams, inits]) => {
        setTeam(myTeam);
        setAllTeams(teams);
        setInitiatives(inits);
        setLoading(false);
      })
      .catch((err) => {
        if (err.message?.includes("401") || err.message?.includes("token")) {
          router.push("/login");
        } else {
          setError(err.message || "Failed to load team");
          setLoading(false);
        }
      });
  }, [router]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-gray-200 border-t-black rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !team) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-red-500">{error || "Team not found"}</p>
      </div>
    );
  }

  const myInitiatives = initiatives.filter(
    (i) => team.currentInitiative && i.title.includes(team.currentInitiative)
  );

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 pt-8 pb-24">
      <div className="mb-8 flex items-center gap-3">
        <Link
          href="/journey/company"
          className="text-[10px] font-bold uppercase tracking-widest text-gray-400 hover:text-black"
        >
          ← Company
        </Link>
        <span className="text-gray-300">/</span>
        <span className="text-[10px] font-bold uppercase tracking-widest text-black">Team</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Team Header */}
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">{team.name}</h1>
            <p className="text-gray-500 text-lg leading-relaxed">{team.description}</p>
            {team.currentInitiative && (
              <div className="mt-4 inline-flex items-center gap-2 bg-black text-white rounded-xl px-4 py-2">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-widest">Current Initiative:</span>
                <span className="text-sm font-medium">{team.currentInitiative}</span>
              </div>
            )}
          </div>

          {/* Responsibilities */}
          {team.responsibilities && (
            <section>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
                What This Team Owns
              </h2>
              <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                <p className="text-gray-800 leading-relaxed">{team.responsibilities}</p>
              </div>
            </section>
          )}

          {/* Active Initiatives */}
          {myInitiatives.length > 0 && (
            <section>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
                Initiative Detail
              </h2>
              {myInitiatives.map((init) => (
                <div
                  key={init.id}
                  className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-2 h-2 bg-green-400 rounded-full" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-green-600">
                      {init.status}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold mb-3">{init.title}</h3>
                  <p className="text-gray-700 leading-relaxed">{init.description}</p>
                </div>
              ))}
            </section>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* All Teams */}
          <section>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
              All Teams
            </h2>
            <div className="space-y-2">
              {allTeams.map((t) => (
                <div
                  key={t.id}
                  className={`rounded-xl px-4 py-3 border text-sm transition-colors ${
                    t.id === team.id
                      ? "bg-black text-white border-black font-bold"
                      : "bg-white border-gray-200 text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <p className="font-medium">{t.name}</p>
                  {t.currentInitiative && (
                    <p className={`text-xs mt-0.5 ${t.id === team.id ? "text-gray-300" : "text-gray-400"}`}>
                      ↳ {t.currentInitiative}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Quick Actions */}
          <section>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
              Actions
            </h2>
            <div className="space-y-2">
              <Link
                href="/journey/workspace"
                className="flex items-center justify-between w-full bg-black text-white rounded-xl px-4 py-3 text-sm font-bold hover:bg-gray-900 transition-colors"
              >
                <span>Active Assignment</span>
                <span>→</span>
              </Link>
              <Link
                href="/journey/company/architecture"
                className="flex items-center justify-between w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium hover:border-gray-300 transition-colors"
              >
                <span>Team Architecture</span>
                <span className="text-gray-400">→</span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
