"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ProductFrame, ReviewSurface, MeetSurface, JourneySurface } from "@/components/landing/ProductFrames";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

const TESTIMONIALS = [
  {
    quote:
      "Orvix completely changed how I approach system design. Before, I was just writing code. Now I actively think about the architecture and trade-offs before touching my keyboard.",
    name: "Alex Chen",
    role: "Backend Engineer",
    avatar: "/avatars/t1.jpg",
  },
  {
    quote:
      "The scenarios are shockingly realistic — it feels exactly like the post-mortems and architecture planning we run internally. A must for any growing engineer.",
    name: "Sarah Jenkins",
    role: "Staff Engineer",
    avatar: "/avatars/t2.jpg",
  },
  {
    quote:
      "I used to freeze in system-design interviews. Practicing with Orvix gave me the mental models to confidently discuss trade-offs and defend my decisions.",
    name: "David Okonkwo",
    role: "Senior Engineer",
    avatar: "/avatars/t3.jpg",
  },
];

export default function LandingPage() {
  const container = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline();
      tl.from(".hero-text > *", { y: 40, opacity: 0, duration: 1, stagger: 0.12, ease: "power4.out" }).from(
        ".hero-frame",
        { y: 60, opacity: 0, duration: 1.1, ease: "power3.out" },
        "-=0.7"
      );

      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => {
        gsap.from(el, {
          scrollTrigger: { trigger: el, start: "top 82%" },
          y: 40,
          opacity: 0,
          duration: 0.8,
          ease: "power3.out",
        });
      });
    },
    { scope: container }
  );

  return (
    <div
      ref={container}
      className="min-h-screen bg-white text-gray-900 font-sans selection:bg-[#266DF0] selection:text-white flex flex-col"
    >
      <MarketingNav />

      {/* ─── Hero ───────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.5]"
          style={{
            backgroundImage:
              "radial-gradient(60rem 40rem at 70% -10%, rgba(38,109,240,0.10), transparent 60%), linear-gradient(to bottom, rgba(38,109,240,0.04), transparent 30%)",
          }}
        />
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 px-6 py-16 md:grid-cols-2 md:px-10 md:py-24">
          <div className="hero-text">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#266DF0]/20 bg-[#266DF0]/5 px-3 py-1 text-xs font-semibold text-[#266DF0]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#266DF0]" />
              Engineering judgment, not just coding drills
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
              Learn to think like a <span className="text-[#266DF0]">senior engineer.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-gray-600">
              Orvix drops you into realistic company simulations — production incidents, architecture decisions, and
              code reviews — then pairs you with mentors who review how you actually think.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/signup"
                className="rounded-full bg-[#266DF0] px-7 py-3.5 text-center text-sm font-semibold text-white shadow-[0_10px_30px_-8px_rgba(38,109,240,0.5)] transition-colors hover:bg-blue-700"
              >
                Begin your journey
              </Link>
              <Link
                href="/program"
                className="rounded-full border border-gray-200 px-7 py-3.5 text-center text-sm font-semibold text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50"
              >
                See how it works
              </Link>
            </div>
            <p className="mt-6 text-sm text-gray-500">
              <span className="font-semibold text-gray-700">Built for backend &amp; platform engineers</span> — from
              mid-level to staff.
            </p>
          </div>

          <div className="hero-frame">
            <ProductFrame title="orvix.dev/journey/review">
              <ReviewSurface />
            </ProductFrame>
          </div>
        </div>
      </section>

      {/* ─── Discipline strip (honest, no fabricated logos) ─────────────────── */}
      <section className="border-y border-gray-100 bg-gray-50/60">
        <div className="mx-auto max-w-7xl px-6 py-8 md:px-10">
          <p className="mb-5 text-center text-xs font-semibold uppercase tracking-widest text-gray-400">
            Practice the judgment senior engineers use every day
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-semibold text-gray-400">
            {["System Design", "Incident Response", "Architecture Decisions", "Code Review", "Mentorship", "Trade-off Analysis"].map(
              (d) => (
                <span key={d} className="whitespace-nowrap">
                  {d}
                </span>
              )
            )}
          </div>
        </div>
      </section>

      {/* ─── How it works (the real Orvix journey) ──────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 py-24 md:px-10">
        <div className="reveal mb-16 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <h2 className="max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Stop solving puzzles. Start making engineering decisions.
          </h2>
          <p className="max-w-sm text-lg text-gray-500">
            Every experience follows the path real engineers take — from company context all the way to mentorship.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              n: "01",
              t: "Read the brief",
              d: "Join a simulated company and team. You get real context — a failing system, a scaling challenge — no boilerplate.",
            },
            {
              n: "02",
              t: "Design & submit",
              d: "Weigh the trade-offs and make the call. Write your technical reflection or open a pull request against the work.",
            },
            {
              n: "03",
              t: "Review & mentorship",
              d: "Get a structured review across engineering dimensions, then meet 1:1 with a mentor to sharpen your judgment.",
            },
          ].map((c) => (
            <div key={c.n} className="reveal rounded-3xl border border-gray-100 bg-white p-8 transition-shadow hover:shadow-lg">
              <div className="mb-5 text-sm font-bold tracking-widest text-[#266DF0]/60">{c.n}</div>
              <h3 className="mb-3 text-xl font-semibold tracking-tight text-gray-900">{c.t}</h3>
              <p className="leading-relaxed text-gray-600">{c.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Product showcase ───────────────────────────────────────────────── */}
      <section className="border-t border-gray-100 bg-gray-50/60">
        <div className="mx-auto max-w-7xl px-6 py-24 md:px-10">
          <div className="grid grid-cols-1 items-center gap-14 md:grid-cols-2">
            <div className="reveal order-2 md:order-1">
              <ProductFrame title="orvix.dev/meet">
                <MeetSurface />
              </ProductFrame>
            </div>
            <div className="reveal order-1 md:order-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#266DF0]">Orvix Meet</span>
              <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Live mentorship, built in.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-gray-600">
                Book a session with a mentor and jump into native video with a shared workspace, the engineering
                context, and your submission side by side. No screen-share gymnastics.
              </p>
            </div>
          </div>

          <div className="mt-20 grid grid-cols-1 items-center gap-14 md:grid-cols-2">
            <div className="reveal">
              <span className="text-xs font-bold uppercase tracking-widest text-[#266DF0]">Your journey</span>
              <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Progress you can actually see.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-gray-600">
                Company → track → sprint → experience → review → mentorship. Every step builds evidence of how your
                engineering judgment is growing — not how many exercises you ground through.
              </p>
            </div>
            <div className="reveal">
              <ProductFrame title="orvix.dev/journey">
                <JourneySurface />
              </ProductFrame>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Feature grid ───────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 py-24 md:px-10">
        <div className="reveal mb-14 max-w-2xl">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Master the unwritten rules of software design.
          </h2>
          <p className="mt-5 text-lg text-gray-600">
            Writing code is the easy part. The hard part is knowing what to write — and why. Orvix builds the intuition.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { t: "System Design", d: "Design for scale, consistency, and failure — and defend the trade-offs." },
            { t: "Incident Response", d: "Triage production incidents, form hypotheses, and write the postmortem." },
            { t: "Architecture Decisions", d: "Propose ADRs, weigh alternatives, and get them reviewed." },
            { t: "Code Review", d: "Give and receive structured reviews across real engineering dimensions." },
          ].map((f, i) => (
            <div key={f.t} className="reveal rounded-2xl border border-gray-100 bg-white p-6">
              <div className="mb-3 text-sm font-bold tracking-widest text-[#266DF0]">0{i + 1}</div>
              <h3 className="mb-2 text-lg font-semibold tracking-tight text-gray-900">{f.t}</h3>
              <p className="text-sm leading-relaxed text-gray-600">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Testimonials ───────────────────────────────────────────────────── */}
      <section className="border-t border-gray-100 bg-gray-50/60">
        <div className="mx-auto max-w-7xl px-6 py-24 md:px-10">
          <div className="reveal mb-14 max-w-2xl">
            <h2 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              Engineers who stopped guessing.
            </h2>
            <p className="mt-5 text-lg text-gray-600">
              What it feels like to build real architectural intuition.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <figure
                key={t.name}
                className="reveal flex flex-col rounded-3xl border border-gray-100 bg-white p-8 shadow-sm"
              >
                <div className="mb-4 text-3xl leading-none text-[#266DF0]">&ldquo;</div>
                <blockquote className="flex-1 text-base leading-relaxed text-gray-700">{t.quote}</blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <Image
                    src={t.avatar}
                    alt={t.name}
                    width={44}
                    height={44}
                    unoptimized
                    className="h-11 w-11 rounded-full"
                  />
                  <div>
                    <div className="text-sm font-bold text-gray-900">{t.name}</div>
                    <div className="text-xs font-medium uppercase tracking-widest text-[#266DF0]/70">{t.role}</div>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Final CTA (honest, no fabricated proof) ────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pb-24 md:px-10">
        <div className="reveal overflow-hidden rounded-3xl bg-gradient-to-br from-[#1e3a8a] to-[#266DF0] px-8 py-16 text-center md:px-16">
          <h2 className="mx-auto max-w-2xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
            Ready to think like the engineer you want to become?
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-blue-100">
            Start your first company simulation today. No setup, no boilerplate — just the decisions that matter.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="rounded-full bg-white px-8 py-3.5 text-sm font-semibold text-[#266DF0] transition-transform hover:scale-[1.02]"
            >
              Create your account
            </Link>
            <Link
              href="/program"
              className="rounded-full border border-white/30 px-8 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Explore the program
            </Link>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
