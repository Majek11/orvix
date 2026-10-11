"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  fetchCompetencyProfile,
  fetchProgressionStatus,
  fetchDevelopmentAreas,
  fetchRecommendedWork,
  EngineerCompetencyProfile,
  ProgressionStatusResponse,
  DevelopmentAreaResponse,
  WorkRecommendationResponse,
  CompetencyProfileItem,
  CompetencyAssessmentLevel
} from "@/lib/competencyApi";

import { CompetencyRadarChart } from "./CompetencyRadarChart";
import { Skeleton, CardSkeleton } from "@/components/ui/Skeleton";

export default function EngineeringProfileDashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<EngineerCompetencyProfile | null>(null);
  const [progression, setProgression] = useState<ProgressionStatusResponse | null>(null);
  const [devAreas, setDevAreas] = useState<DevelopmentAreaResponse | null>(null);
  const [recommendations, setRecommendations] = useState<WorkRecommendationResponse | null>(null);
  
  const [activeTab, setActiveTab] = useState<'overview' | 'strengths' | 'development' | 'matrix' | 'recommendations'>('overview');
  const [selectedCompetency, setSelectedCompetency] = useState<CompetencyProfileItem | null>(null);
  const [previewRecommendation, setPreviewRecommendation] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [profData, progData, devData, recData] = await Promise.all([
        fetchCompetencyProfile(),
        fetchProgressionStatus(),
        fetchDevelopmentAreas(),
        fetchRecommendedWork()
      ]);
      setProfile(profData);
      setProgression(progData);
      setDevAreas(devData);
      setRecommendations(recData);
    } catch (err: any) {
      console.error("Failed to load engineering competency profile:", err);
      setError(err.message || "Failed to load competency profile.");
    } finally {
      setLoading(false);
    }
  };

  const getLevelBadge = (level: CompetencyAssessmentLevel) => {
    switch (level) {
      case 'STRONG':
        return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">STRONG</span>;
      case 'CAPABLE':
        return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-indigo-100 text-indigo-800 border border-indigo-300">CAPABLE</span>;
      case 'DEVELOPING':
        return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-amber-100 text-amber-800 border border-amber-300">DEVELOPING</span>;
      case 'INTRODUCED':
        return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-blue-100 text-blue-800 border border-blue-300">INTRODUCED</span>;
      default:
        return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-gray-100 text-gray-500 border border-gray-200">NOT OBSERVED</span>;
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-8">
        <div className="bg-white border border-gray-200 rounded-xl p-8 space-y-6">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
          <div className="grid grid-cols-4 gap-4 pt-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  if (error || !profile || !progression) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="bg-red-50 border border-red-200 p-6 rounded-lg text-red-700">
          <h3 className="font-bold text-sm uppercase tracking-wider mb-2">Error Loading Engineering Profile</h3>
          <p className="text-sm font-mono mb-4">{error || "Unable to retrieve progression state."}</p>
          <button
            onClick={loadData}
            className="px-4 py-2 bg-black text-white text-xs font-bold uppercase tracking-wider rounded hover:bg-gray-800 transition-colors"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  const nextReqs = progression.nextLevelRequirements;
  const capablePercentage = nextReqs
    ? Math.min(100, Math.round((nextReqs.currentCapableCompetencies / (nextReqs.requiredCapableCompetencies || 1)) * 100))
    : 100;

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-8">
      {/* 1. Header & Progression Status Header */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-gray-100">
          <div>
            <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
              Engineering Progression & Intelligence
            </p>
            <div className="flex items-center space-x-3 mb-2">
              <span className="px-3 py-1 bg-[#266DF0] text-white text-[10px] font-mono font-extrabold uppercase tracking-widest rounded shadow-xs">
                LEVEL {progression.rankOrder} OF 4
              </span>
              <span className="text-xs font-mono text-gray-400">ENGINEERING PROGRESSION TIER</span>
            </div>
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
              {progression.currentTitle}
            </h1>
            <p className="text-sm text-gray-600 mt-1 max-w-2xl leading-relaxed">
              {progression.description}
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 md:min-w-[320px] space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold uppercase text-gray-500 tracking-wider">PROMOTION PROGRESS</span>
              <span className="font-mono font-bold text-black">{capablePercentage}%</span>
            </div>
            <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
              <div
                className="bg-black h-full transition-all duration-500"
                style={{ width: `${capablePercentage}%` }}
              />
            </div>
            {nextReqs && (
              <p className="text-[11px] text-gray-500">
                Next Tier: <span className="font-bold text-black">{nextReqs.nextLevelTitle}</span> ({nextReqs.currentCapableCompetencies}/{nextReqs.requiredCapableCompetencies} Capable Competencies)
              </p>
            )}
          </div>
        </div>

        {/* 2. Key Metrics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
            <p className="text-[10px] font-bold tracking-widest text-gray-400 uppercase">Demonstrated Strengths</p>
            <p className="text-2xl font-extrabold text-black mt-1">{profile.demonstratedStrengths.length}</p>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
            <p className="text-[10px] font-bold tracking-widest text-gray-400 uppercase">Development Areas</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">{profile.developmentAreas.length}</p>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
            <p className="text-[10px] font-bold tracking-widest text-gray-400 uppercase">Total Review Observations</p>
            <p className="text-2xl font-extrabold text-black mt-1">{profile.totalEvidenceCount}</p>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
            <p className="text-[10px] font-bold tracking-widest text-gray-400 uppercase">Competencies Tracked</p>
            <p className="text-2xl font-extrabold text-black mt-1">{profile.allCompetencies.length}</p>
          </div>
        </div>
      </div>

      {/* 3. Navigation Tabs */}
      <div className="flex border-b border-gray-200 space-x-6 overflow-x-auto text-xs font-bold uppercase tracking-wider">
        <button
          onClick={() => setActiveTab('overview')}
          className={`pb-3 border-b-2 transition-colors whitespace-nowrap ${activeTab === 'overview' ? 'border-black text-black' : 'border-transparent text-gray-400 hover:text-black'}`}
        >
          Overview Profile
        </button>
        <button
          onClick={() => setActiveTab('strengths')}
          className={`pb-3 border-b-2 transition-colors whitespace-nowrap ${activeTab === 'strengths' ? 'border-black text-black' : 'border-transparent text-gray-400 hover:text-black'}`}
        >
          Demonstrated Strengths ({profile.demonstratedStrengths.length})
        </button>
        <button
          onClick={() => setActiveTab('development')}
          className={`pb-3 border-b-2 transition-colors whitespace-nowrap ${activeTab === 'development' ? 'border-black text-black' : 'border-transparent text-gray-400 hover:text-black'}`}
        >
          Development Areas ({profile.developmentAreas.length})
        </button>
        <button
          onClick={() => setActiveTab('matrix')}
          className={`pb-3 border-b-2 transition-colors whitespace-nowrap ${activeTab === 'matrix' ? 'border-black text-black' : 'border-transparent text-gray-400 hover:text-black'}`}
        >
          Full Competency Matrix
        </button>
        <button
          onClick={() => setActiveTab('recommendations')}
          className={`pb-3 border-b-2 transition-colors whitespace-nowrap ${activeTab === 'recommendations' ? 'border-black text-black' : 'border-transparent text-gray-400 hover:text-black'}`}
        >
          Work Recommendations ({recommendations?.recommendations.length || 0})
        </button>
      </div>

      {/* 4. Tab Content Panels */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Strengths & Development Highlights */}
          <div className="lg:col-span-2 space-y-6">
            {/* SVG Competency Radar Chart */}
            <CompetencyRadarChart competencies={profile.allCompetencies} />

            {/* Strengths Card */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-extrabold text-base text-black tracking-tight uppercase">Demonstrated Strengths</h3>
                <button
                  onClick={() => setActiveTab('strengths')}
                  className="text-xs font-bold text-gray-500 hover:text-black uppercase tracking-wider"
                >
                  View All ({profile.demonstratedStrengths.length}) →
                </button>
              </div>

              {profile.demonstratedStrengths.length === 0 ? (
                <p className="text-sm text-gray-500 italic">No competencies demonstrated at CAPABLE level yet. Complete work reviews to build evidence.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {profile.demonstratedStrengths.slice(0, 4).map((comp) => (
                    <div key={comp.key} className="p-4 bg-gray-50 border border-gray-100 rounded-lg space-y-2">
                      <div className="flex justify-between items-start">
                        <h4 className="font-bold text-sm text-black">{comp.name}</h4>
                        {getLevelBadge(comp.currentLevel)}
                      </div>
                      <p className="text-xs text-gray-500 line-clamp-2">{comp.description}</p>
                      <div className="flex justify-between items-center text-[10px] font-mono text-gray-400 pt-2 border-t border-gray-200">
                        <span>Category: {comp.category}</span>
                        <span>{comp.evidenceCount} evidence items</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Development Areas Card */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-extrabold text-base text-black tracking-tight uppercase">Active Development Areas</h3>
                <button
                  onClick={() => setActiveTab('development')}
                  className="text-xs font-bold text-amber-600 hover:text-amber-800 uppercase tracking-wider"
                >
                  View Observations →
                </button>
              </div>

              {profile.developmentAreas.length === 0 ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm">
                  ✓ No active development concerns identified in recent engineering reviews.
                </div>
              ) : (
                <div className="space-y-3">
                  {profile.developmentAreas.map((comp) => (
                    <div key={comp.key} className="p-4 bg-amber-50/50 border border-amber-200/60 rounded-lg space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-sm text-black">{comp.name}</span>
                        {getLevelBadge(comp.currentLevel)}
                      </div>
                      {comp.recentEvidence.length > 0 && (
                        <p className="text-xs text-amber-900 bg-amber-100/70 p-2.5 rounded font-mono">
                          "{comp.recentEvidence[0].observation}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Next Tier Checklist & Focus Work */}
          <div className="space-y-6">
            {/* Progression Checklist */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
              <h3 className="font-extrabold text-sm uppercase tracking-wider text-black">Progression Requirements</h3>
              {nextReqs ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-start space-x-3 p-3 bg-gray-50 rounded-lg">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold ${nextReqs.currentCapableCompetencies >= nextReqs.requiredCapableCompetencies ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-600'}`}>
                      {nextReqs.currentCapableCompetencies >= nextReqs.requiredCapableCompetencies ? '✓' : '1'}
                    </span>
                    <div>
                      <p className="font-bold text-black">Demonstrate {nextReqs.requiredCapableCompetencies} Competencies at CAPABLE Level</p>
                      <p className="text-gray-500 mt-0.5">Current: {nextReqs.currentCapableCompetencies} of {nextReqs.requiredCapableCompetencies}</p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3 p-3 bg-gray-50 rounded-lg">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold ${nextReqs.currentTotalEvidence >= nextReqs.requiredTotalEvidence ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-600'}`}>
                      {nextReqs.currentTotalEvidence >= nextReqs.requiredTotalEvidence ? '✓' : '2'}
                    </span>
                    <div>
                      <p className="font-bold text-black">Accumulate {nextReqs.requiredTotalEvidence} Total Review Evidence Items</p>
                      <p className="text-gray-500 mt-0.5">Current: {nextReqs.currentTotalEvidence} of {nextReqs.requiredTotalEvidence}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-gray-500">You have achieved the highest engineering progression tier!</p>
              )}
            </div>

            {/* Quick Recommended Work Card */}
            {recommendations && recommendations.recommendations.length > 0 && (
              <div className="bg-black text-white rounded-xl p-6 shadow-sm space-y-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">TARGETED ASSIGNMENT</span>
                  <h4 className="font-bold text-base text-white">{recommendations.recommendations[0].title}</h4>
                </div>
                <p className="text-xs text-gray-300 line-clamp-2">
                  {recommendations.recommendations[0].rationale}
                </p>
                <button
                  onClick={() => router.push('/journey/simulation')}
                  className="w-full py-2.5 bg-white text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-gray-100 transition-colors"
                >
                  Start Work Assignment →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Strengths */}
      {activeTab === 'strengths' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {profile.demonstratedStrengths.length === 0 ? (
            <div className="col-span-2 p-8 bg-white border border-gray-200 rounded-xl text-center">
              <p className="text-gray-500 text-sm">No competencies marked at CAPABLE or STRONG level yet.</p>
            </div>
          ) : (
            profile.demonstratedStrengths.map((comp) => (
              <div key={comp.key} className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-base text-black">{comp.name}</h3>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-gray-400">{comp.category}</span>
                  </div>
                  {getLevelBadge(comp.currentLevel)}
                </div>
                <p className="text-xs text-gray-600">{comp.description}</p>
                
                {comp.recentEvidence.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-gray-100">
                    <h5 className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Review Observations ({comp.recentEvidence.length})</h5>
                    {comp.recentEvidence.map((ev) => (
                      <div key={ev.id} className="p-3 bg-gray-50 rounded border border-gray-100 text-xs text-gray-700 space-y-1">
                        <p className="font-mono">"{ev.observation}"</p>
                        <span className="text-[10px] text-gray-400 block">{new Date(ev.createdAt).toLocaleDateString()} • Source: {ev.source}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: Development Areas */}
      {activeTab === 'development' && (
        <div className="space-y-6">
          {devAreas && devAreas.developmentAreas.length > 0 ? (
            devAreas.developmentAreas.map((item) => (
              <div key={item.competencyKey} className="bg-white border border-amber-200 rounded-xl p-6 shadow-sm space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-base text-black">{item.competencyName}</h3>
                  {getLevelBadge(item.currentLevel)}
                </div>
                <p className="text-xs text-gray-700 font-medium">{item.reason}</p>

                {item.recentObservations.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h5 className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Specific Observations:</h5>
                    <div className="space-y-2">
                      {item.recentObservations.map((obs, idx) => (
                        <div key={idx} className="p-3 bg-amber-50 text-amber-900 text-xs rounded border border-amber-200/50 font-mono">
                          "{obs}"
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="p-8 bg-white border border-gray-200 rounded-xl text-center">
              <p className="text-gray-500 text-sm">No active development concerns identified.</p>
            </div>
          )}
        </div>
      )}

      {/* Tab: Full Competency Matrix */}
      {activeTab === 'matrix' && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="font-extrabold text-base uppercase tracking-wider text-black">12 Engineering Competencies</h3>
            <span className="text-xs text-gray-400 font-mono">Filterable by demonstrated evidence</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profile.allCompetencies.map((comp) => (
              <div
                key={comp.key}
                onClick={() => setSelectedCompetency(comp)}
                className={`p-4 border rounded-xl cursor-pointer transition-all hover:border-black hover:shadow-md ${selectedCompetency?.key === comp.key ? 'border-black bg-gray-50' : 'border-gray-200 bg-white'}`}
              >
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-bold text-sm text-black">{comp.name}</h4>
                  {getLevelBadge(comp.currentLevel)}
                </div>
                <p className="text-xs text-gray-500 line-clamp-2 mb-3">{comp.description}</p>
                <div className="flex justify-between items-center text-[10px] font-mono text-gray-400 pt-2 border-t border-gray-100">
                  <span>Category: {comp.category}</span>
                  <span>{comp.evidenceCount} observations</span>
                </div>
              </div>
            ))}
          </div>

          {/* Selected Competency Detail Modal / Drawer */}
          {selectedCompetency && (
            <div className="p-6 bg-gray-50 border border-gray-300 rounded-xl space-y-4 mt-6">
              <div className="flex justify-between items-center border-b border-gray-200 pb-3">
                <div>
                  <h4 className="font-extrabold text-lg text-black">{selectedCompetency.name}</h4>
                  <p className="text-xs text-gray-500">{selectedCompetency.description}</p>
                </div>
                <button
                  onClick={() => setSelectedCompetency(null)}
                  className="text-xs font-bold text-gray-400 hover:text-black uppercase"
                >
                  Close [×]
                </button>
              </div>

              <div className="space-y-3">
                <h5 className="text-xs font-bold uppercase tracking-wider text-black">Evidence & Evaluation History ({selectedCompetency.recentEvidence.length})</h5>
                {selectedCompetency.recentEvidence.length === 0 ? (
                  <p className="text-xs text-gray-400 italic">No explicit review evidence recorded for this competency yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedCompetency.recentEvidence.map((ev) => (
                      <div key={ev.id} className="p-3 bg-white border border-gray-200 rounded text-xs text-gray-700 space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-black">{ev.assessmentLevel}</span>
                          <span className="text-[10px] text-gray-400">{new Date(ev.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="font-mono text-gray-800">"{ev.observation}"</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab: Recommendations */}
      {activeTab === 'recommendations' && (
        <div className="space-y-6">
          {recommendations && (
            <div className="bg-gray-900 text-white p-6 rounded-xl space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">RECOMMENDATION RATIONALE</span>
              <p className="text-sm font-medium">{recommendations.rationaleSummary}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {recommendations?.recommendations.map((item) => (
              <div key={item.assignmentId} className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-gray-400">{item.difficulty} • {item.estimatedMinutes} mins</span>
                    <h3 className="font-bold text-base text-black mt-0.5">{item.title}</h3>
                  </div>
                  <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-full bg-gray-100 text-black border border-gray-200">
                    TARGET: {item.targetCompetencyName}
                  </span>
                </div>

                <p className="text-xs text-gray-600 line-clamp-3">{item.description}</p>

                <div className="p-3 bg-gray-50 border border-gray-100 rounded text-xs text-gray-700 space-y-1">
                  <span className="font-bold text-[10px] uppercase text-gray-400 tracking-wider">Why this work assignment:</span>
                  <p className="font-medium text-black">{item.rationale}</p>
                </div>

                <button
                  onClick={() => router.push('/journey/simulation')}
                  className="w-full py-2.5 bg-black text-white text-xs font-bold uppercase tracking-wider rounded hover:bg-gray-800 transition-colors"
                >
                  Start Assignment →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
