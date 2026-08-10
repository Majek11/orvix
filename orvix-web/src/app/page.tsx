"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Register GSAP plugins
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

export default function LandingPage() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    // Hero Section Animations
    const tl = gsap.timeline();
    
    tl.from(".hero-text > *", {
      y: 60,
      opacity: 0,
      duration: 1.2,
      stagger: 0.15,
      ease: "power4.out",
    })
    .from(".hero-image", {
      scale: 0.8,
      rotation: 2,
      opacity: 0,
      duration: 1.5,
      ease: "elastic.out(1, 0.75)",
    }, "-=1");

    // Continuous subtle floating animation for hero image
    gsap.to(".hero-image img", {
      y: -15,
      duration: 2.5,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut"
    });

    // "How it Works" Cards
    gsap.from(".how-it-works-card", {
      scrollTrigger: {
        trigger: ".how-it-works-section",
        start: "top 75%",
      },
      y: 100,
      opacity: 0,
      duration: 1,
      stagger: 0.2,
      ease: "back.out(1.5)"
    });

    // Feature Highlight Text & Items
    gsap.from(".feature-highlight-text", {
      scrollTrigger: {
        trigger: ".feature-section",
        start: "top 75%",
      },
      x: -50,
      opacity: 0,
      duration: 1,
      ease: "power3.out"
    });

    gsap.from(".feature-item", {
      scrollTrigger: {
        trigger: ".feature-section",
        start: "top 60%",
      },
      y: 30,
      opacity: 0,
      duration: 0.8,
      stagger: 0.15,
      ease: "power3.out"
    });

    // Testimonial Cards
    gsap.from(".testimonial-card", {
      scrollTrigger: {
        trigger: ".testimonials-section",
        start: "top 80%",
      },
      scale: 0.8,
      y: 50,
      rotation: (index) => (index % 2 === 0 ? 3 : -3), // Slight alternating rotation
      opacity: 0,
      duration: 1,
      stagger: 0.2,
      ease: "power4.out"
    });

    // Reset rotation on hover using GSAP
    const testimonialCards = gsap.utils.toArray('.testimonial-card');
    testimonialCards.forEach((card: any) => {
      card.addEventListener('mouseenter', () => {
        gsap.to(card, { rotation: 0, scale: 1.05, duration: 0.3, ease: "power2.out" });
      });
      card.addEventListener('mouseleave', () => {
        // Find its original rotation based on index
        const index = testimonialCards.indexOf(card);
        gsap.to(card, { rotation: index % 2 === 0 ? 3 : -3, scale: 1, duration: 0.3, ease: "power2.out" });
      });
    });

    // Stats Section
    gsap.from(".stat-item", {
      scrollTrigger: {
        trigger: ".stats-section",
        start: "top 85%",
      },
      y: 50,
      opacity: 0,
      duration: 0.8,
      stagger: 0.15,
      ease: "power2.out"
    });

  }, { scope: container });

  return (
    <div ref={container} className="min-h-screen bg-white text-black font-sans selection:bg-[#266DF0] selection:text-white flex flex-col overflow-hidden">
      {/* Navbar */}
      <header className="flex flex-col md:flex-row md:items-center justify-between px-6 md:px-16 py-4 md:py-6 sticky top-0 bg-white/90 backdrop-blur-sm z-50">
        <div className="flex items-center justify-between w-full md:w-auto">
          <div className="font-bold text-xl tracking-tight flex items-center space-x-2">
            <span>// Orvix</span>
          </div>
          <div className="md:hidden flex items-center space-x-4">
            <Link href="/login" className="text-[10px] font-bold tracking-widest hover:text-[#266DF0] transition-colors uppercase flex items-center space-x-1">
              <span>LOG IN</span>
              <span>↗</span>
            </Link>
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-2 -mr-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {isMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
        
        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center space-x-12 text-sm font-semibold tracking-wide uppercase">
          <Link href="/program" className="hover:text-gray-500 transition-colors whitespace-nowrap">PROGRAM</Link>
          <Link href="/pricing" className="hover:text-gray-500 transition-colors whitespace-nowrap">PRICING</Link>
          <Link href="/about" className="hover:text-gray-500 transition-colors whitespace-nowrap">ABOUT</Link>
        </nav>
        <div className="hidden md:block">
          <Link href="/login" className="text-sm font-bold tracking-widest hover:text-[#266DF0] transition-colors uppercase flex items-center space-x-2">
            <span>LOG IN</span>
            <span>↗</span>
          </Link>
        </div>

      </header>

      {/* Mobile Nav Overlay */}
      <div className={`fixed inset-0 z-[100] transform transition-transform duration-300 ease-in-out ${isMenuOpen ? "translate-x-0" : "translate-x-full"} md:hidden flex flex-col`} style={{backgroundColor: '#e5eeff'}}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#266DF0]/15">
          <span className="font-bold text-xl tracking-tight text-gray-900">// Orvix</span>
          <button onClick={() => setIsMenuOpen(false)} className="p-2 -mr-2 text-gray-500 hover:text-gray-900 transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="flex flex-col space-y-8 p-8 text-sm font-bold tracking-widest uppercase text-gray-700 flex-1">
          <Link href="/program" onClick={() => setIsMenuOpen(false)} className="hover:text-[#266DF0] transition-colors">PROGRAM</Link>
          <Link href="/pricing" onClick={() => setIsMenuOpen(false)} className="hover:text-[#266DF0] transition-colors">PRICING</Link>
          <Link href="/about" onClick={() => setIsMenuOpen(false)} className="hover:text-[#266DF0] transition-colors">ABOUT</Link>
          <div className="flex-1" />
          <Link href="/login" onClick={() => setIsMenuOpen(false)} className="inline-flex items-center space-x-2 bg-[#266DF0] text-white px-6 py-4 rounded-full text-xs font-bold tracking-widest uppercase hover:bg-blue-700 transition-colors w-fit">
            <span>LOG IN</span>
            <span>↗</span>
          </Link>
        </div>
      </div>

      {/* Main Hero Area */}
      <main className="flex flex-col md:flex-row pb-12 overflow-hidden">
        <div className="flex-1 flex flex-col justify-center px-8 md:px-16 py-20 bg-white hero-text">
          <h1 className="text-5xl md:text-6xl lg:text-7xl font-medium tracking-tight leading-[1.05]">
            Become a more thoughtful engineer.
          </h1>
          
          <p className="mt-8 text-xl text-gray-600 max-w-lg leading-relaxed">
            Explore the world of creative software engineering with realistic scenarios and take your decision-making skills to the next level.
          </p>

          <div className="mt-12 flex flex-col sm:flex-row items-start sm:items-center space-y-4 sm:space-y-0 sm:space-x-8">
            <Link href="/signup" className="bg-[#266DF0] text-white px-8 py-4 rounded-full text-sm font-bold tracking-widest uppercase hover:bg-blue-700 transition-colors shadow-[0_8px_30px_rgb(38,109,240,0.3)]">
              BEGIN JOURNEY
            </Link>
            <button className="flex items-center space-x-3 group hover:opacity-70 transition-opacity">
              <div className="w-12 h-12 rounded-full flex items-center justify-center border border-gray-200">
                <div className="w-3 h-3 bg-black clip-triangle ml-1" style={{ clipPath: 'polygon(0 0, 0 100%, 100% 50%)' }}></div>
              </div>
              <span className="text-sm font-bold tracking-widest uppercase text-gray-700">
                WATCH VIDEO
              </span>
            </button>
          </div>
          
          <div className="mt-16 flex items-center space-x-3 text-sm text-gray-500 font-medium">
            <span className="text-[#266DF0] text-lg leading-none font-bold">*</span>
            <span>Realistic scenarios for backend engineers</span>
          </div>
        </div>

        <div className="flex-1 relative min-h-[400px] md:min-h-[600px] flex items-center justify-center p-8 hero-image">
          <Image 
            src="/hero-graphic.png" 
            alt="Abstract graphic with toggle switch and cursor" 
            width={800} 
            height={800}
            className="w-full h-auto max-w-[85%] object-contain opacity-90 drop-shadow-2xl"
            priority
          />
        </div>
      </main>

      {/* Section: How it Works */}
      <section className="py-24 bg-white how-it-works-section">
        <div className="px-8 md:px-16 flex flex-col md:flex-row items-start md:items-end justify-between mb-20 max-w-7xl mx-auto w-full">
          <h2 className="text-4xl md:text-5xl font-medium tracking-tight max-w-2xl leading-[1.1]">
            Stop coding. <br/>Start deciding.
          </h2>
          <p className="text-lg text-gray-500 max-w-sm mt-6 md:mt-0">
            We give you the context, you make the architecture decisions. No boilerplate, no setup. Just pure engineering problem-solving.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 px-8 md:px-16 max-w-7xl mx-auto w-full">
          <div className="bg-[#266DF0]/5 border border-[#266DF0]/10 rounded-3xl p-8 md:p-10 how-it-works-card">
            <div className="text-[#266DF0]/60 text-sm font-bold tracking-widest mb-6">01</div>
            <h3 className="text-xl font-bold tracking-tight mb-4 text-gray-900">Read The Brief</h3>
            <p className="text-gray-600 leading-relaxed font-medium">You are given a realistic business problem, a failing system, or a scaling challenge. No code, just raw context.</p>
          </div>
          <div className="bg-indigo-50/50 border border-indigo-100 rounded-3xl p-8 md:p-10 how-it-works-card">
            <div className="text-indigo-400 text-sm font-bold tracking-widest mb-6">02</div>
            <h3 className="text-xl font-bold tracking-tight mb-4 text-gray-900">Design the Solution</h3>
            <p className="text-gray-600 leading-relaxed font-medium">Weigh the trade-offs. Should you use Kafka or SQS? A monolith or microservices? Write your technical reflection.</p>
          </div>
          <div className="bg-sky-50/50 border border-sky-100 rounded-3xl p-8 md:p-10 how-it-works-card">
            <div className="text-sky-400 text-sm font-bold tracking-widest mb-6">03</div>
            <h3 className="text-xl font-bold tracking-tight mb-4 text-gray-900">Compare & Grow</h3>
            <p className="text-gray-600 leading-relaxed font-medium">See how Staff and Principal engineers solved the exact same problem. Learn the actual mental models they used.</p>
          </div>
        </div>
      </section>

      {/* Feature Highlight Section */}
      <section className="py-24 bg-[#FAFAFA] feature-section overflow-hidden">
        <div className="px-8 md:px-16 max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between">
          <div className="flex-1 md:pr-24 mb-16 md:mb-0 feature-highlight-text">
            <h2 className="text-4xl md:text-5xl font-medium tracking-tight leading-[1.1] mb-8">
              Master the unwritten rules of software design.
            </h2>
            <p className="text-lg text-gray-600 leading-relaxed">
              Writing code is the easy part. The hard part is knowing what to write. Orvix immerses you in the exact architectural challenges faced by senior engineers, forcing you to develop the intuition required to scale systems without writing a single line of code.
            </p>
          </div>
          <div className="flex-1 grid grid-cols-2 gap-x-12 gap-y-16 w-full">
            <div className="feature-item">
              <span className="font-bold text-sm tracking-widest uppercase text-[#266DF0] block mb-2">01</span>
              <span className="font-semibold text-lg tracking-tight">System Design</span>
            </div>
            <div className="feature-item">
              <span className="font-bold text-sm tracking-widest uppercase text-[#266DF0] block mb-2">02</span>
              <span className="font-semibold text-lg tracking-tight">Trade-off Analysis</span>
            </div>
            <div className="feature-item">
              <span className="font-bold text-sm tracking-widest uppercase text-[#266DF0] block mb-2">03</span>
              <span className="font-semibold text-lg tracking-tight">Incident Response</span>
            </div>
            <div className="feature-item">
              <span className="font-bold text-sm tracking-widest uppercase text-[#266DF0] block mb-2">04</span>
              <span className="font-semibold text-lg tracking-tight">Architecture</span>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-24 bg-white testimonials-section overflow-hidden">
        <div className="px-8 md:px-16 mb-20 max-w-7xl mx-auto w-full">
          <h2 className="text-4xl md:text-5xl font-medium tracking-tight max-w-2xl leading-[1.1]">
            Trusted by engineers worldwide.
          </h2>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 px-8 md:px-16 max-w-7xl mx-auto w-full">
          <div className="bg-[#266DF0]/5 border border-[#266DF0]/10 rounded-3xl p-8 testimonial-card will-change-transform">
            <div className="text-[#266DF0] text-3xl font-serif mb-6 leading-none">&ldquo;</div>
            <p className="text-base leading-relaxed mb-8 text-gray-800 font-medium">
              Orvix completely changed how I approach system design. Before, I was just writing code. Now, I am actively thinking about the architecture and trade-offs before touching my keyboard.
            </p>
            <div className="flex items-center space-x-4">
              <Image src="https://i.pravatar.cc/150?u=a042581f4e29026024d" alt="Alex Chen" width={44} height={44} className="rounded-full bg-gray-100" />
              <div>
                <div className="font-bold text-sm">Alex Chen</div>
                <div className="text-[10px] text-[#266DF0]/70 uppercase tracking-widest mt-1">Backend @ Stripe</div>
              </div>
            </div>
          </div>

          <div className="bg-indigo-50/50 border border-indigo-100 rounded-3xl p-8 testimonial-card will-change-transform">
            <div className="text-indigo-400 text-3xl font-serif mb-6 leading-none">&ldquo;</div>
            <p className="text-base leading-relaxed mb-8 text-gray-800 font-medium">
              The scenarios are shockingly realistic. It feels exactly like the post-mortems and architecture planning meetings we have internally. An absolute must for any growing developer.
            </p>
            <div className="flex items-center space-x-4">
              <Image src="https://i.pravatar.cc/150?u=a042581f4e29026704d" alt="Sarah Jenkins" width={44} height={44} className="rounded-full bg-gray-100" />
              <div>
                <div className="font-bold text-sm">Sarah Jenkins</div>
                <div className="text-[10px] text-indigo-400 uppercase tracking-widest mt-1">Staff @ Vercel</div>
              </div>
            </div>
          </div>

          <div className="bg-sky-50/50 border border-sky-100 rounded-3xl p-8 testimonial-card will-change-transform">
            <div className="text-sky-400 text-3xl font-serif mb-6 leading-none">&ldquo;</div>
            <p className="text-base leading-relaxed mb-8 text-gray-800 font-medium">
              I used to freeze during system design interviews. Practicing with Orvix gave me the mental models to confidently discuss trade-offs and elegantly defend my technical decisions.
            </p>
            <div className="flex items-center space-x-4">
              <Image src="https://i.pravatar.cc/150?u=a04258114e29026702d" alt="David Okonkwo" width={44} height={44} className="rounded-full bg-gray-100" />
              <div>
                <div className="font-bold text-sm">David Okonkwo</div>
                <div className="text-[10px] text-sky-400 uppercase tracking-widest mt-1">Senior Dev @ Linear</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Stats Grid Above Footer */}
      <section className="py-24 bg-[#FAFAFA] border-y border-gray-100 stats-section">
        <div className="max-w-7xl mx-auto px-8 md:px-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-center md:text-left divide-y md:divide-y-0 md:divide-x divide-gray-200">
            <div className="md:pr-12 pt-8 md:pt-0 stat-item">
              <div className="text-5xl font-medium tracking-tight mb-4">10k+</div>
              <div className="text-xs font-bold uppercase tracking-widest text-gray-500">Engineers Upskilled</div>
              <p className="mt-4 text-sm text-gray-400">Practicing architectural trade-offs daily.</p>
            </div>
            <div className="md:px-12 pt-8 md:pt-0 stat-item">
              <div className="text-5xl font-medium tracking-tight mb-4">50+</div>
              <div className="text-xs font-bold uppercase tracking-widest text-gray-500">Realistic Scenarios</div>
              <p className="mt-4 text-sm text-gray-400">From flash sales to database deadlocks.</p>
            </div>
            <div className="md:pl-12 pt-8 md:pt-0 stat-item">
              <div className="text-5xl font-medium tracking-tight mb-4">500+</div>
              <div className="text-xs font-bold uppercase tracking-widest text-gray-500">Simulated Companies</div>
              <p className="mt-4 text-sm text-gray-400">Explore engineering teams of all sizes.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white text-black pt-16 pb-8 px-8 md:px-16 border-t border-gray-100">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-end pb-16">
          <div>
            <h2 className="text-3xl font-bold tracking-tight mb-4">// ORVIX</h2>
            <p className="text-gray-500 max-w-xs text-sm">
              Where engineers learn to think. Not just type.
            </p>
          </div>
          <div className="mt-12 md:mt-0 flex space-x-16 text-xs font-semibold tracking-widest uppercase text-gray-400">
            <div className="flex flex-col space-y-4">
              <Link href="/program" className="hover:text-black transition-colors">Program</Link>
              <Link href="/pricing" className="hover:text-black transition-colors">Pricing</Link>
              <Link href="/about" className="hover:text-black transition-colors">About</Link>
            </div>
            <div className="flex flex-col space-y-4">
              <Link href="#" className="hover:text-black transition-colors">Twitter</Link>
              <Link href="#" className="hover:text-black transition-colors">GitHub</Link>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto flex justify-between items-center text-[10px] font-semibold tracking-widest uppercase text-gray-400 pt-8 border-t border-gray-100">
          <span>© 2026 Orvix Inc.</span>
        </div>
      </footer>
    </div>
  );
}
