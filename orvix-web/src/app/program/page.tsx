import Link from "next/link";

export default function ProgramPage() {
  return (
    <div className="min-h-screen bg-white text-black font-sans selection:bg-[#266DF0] selection:text-white flex flex-col">
      <header className="flex items-center justify-between px-8 md:px-16 py-6 sticky top-0 bg-white/90 backdrop-blur-sm z-50 border-b border-gray-100">
        <div className="font-bold text-xl tracking-tight flex items-center space-x-2">
          <Link href="/">// Orvix</Link>
        </div>
        <nav className="hidden md:flex items-center space-x-12 text-sm font-semibold tracking-wide uppercase">
          <Link href="/program" className="text-[#266DF0]">PROGRAM</Link>
          <Link href="/pricing" className="hover:text-gray-500 transition-colors">PRICING</Link>
          <Link href="/about" className="hover:text-gray-500 transition-colors">ABOUT</Link>
        </nav>
        <div>
          <Link href="/login" className="text-sm font-bold tracking-widest hover:text-[#266DF0] transition-colors uppercase flex items-center space-x-2">
            <span>LOG IN</span>
            <span>↗</span>
          </Link>
        </div>
      </header>
      
      <main className="flex-1">
        <section className="px-8 md:px-16 py-24 md:py-32 max-w-5xl mx-auto">
          <h1 className="text-5xl md:text-7xl font-medium tracking-tight mb-8">The Curriculum</h1>
          <p className="text-xl text-gray-600 max-w-2xl leading-relaxed">
            Our program is not a bootcamp. It is a rigorous simulation environment designed to transition you from executing tasks to designing resilient architectures.
          </p>
        </section>

        <section className="px-8 md:px-16 py-24 bg-[#FAFAFA]">
          <div className="max-w-5xl mx-auto space-y-16">
            <div className="flex flex-col md:flex-row gap-8 border-l border-gray-200 pl-8 relative">
              <div className="absolute w-3 h-3 bg-[#266DF0] rounded-full -left-1.5 top-2 shadow-[0_0_10px_rgba(38,109,240,0.5)]"></div>
              <div className="md:w-1/3">
                <h3 className="text-sm font-bold tracking-widest uppercase text-[#266DF0] mb-2">Phase 01</h3>
                <h2 className="text-2xl font-medium tracking-tight">System Fundamentals</h2>
              </div>
              <div className="md:w-2/3">
                <p className="text-gray-600 leading-relaxed text-lg">Mastering the primitives. We cover database scaling, caching strategies, and API contract design through hands-on scenarios where a monolith is beginning to fracture under load.</p>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-8 border-l border-gray-200 pl-8 relative">
              <div className="absolute w-3 h-3 bg-white border-2 border-gray-300 rounded-full -left-1.5 top-2"></div>
              <div className="md:w-1/3">
                <h3 className="text-sm font-bold tracking-widest uppercase text-gray-400 mb-2">Phase 02</h3>
                <h2 className="text-2xl font-medium tracking-tight">Event-Driven Architecture</h2>
              </div>
              <div className="md:w-2/3">
                <p className="text-gray-600 leading-relaxed text-lg">Transitioning from synchronous to asynchronous communication. You will resolve deadlocks, design message queues, and handle eventual consistency across distributed services.</p>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-8 border-l border-gray-200 pl-8 relative pb-8">
              <div className="absolute w-3 h-3 bg-white border-2 border-gray-300 rounded-full -left-1.5 top-2"></div>
              <div className="md:w-1/3">
                <h3 className="text-sm font-bold tracking-widest uppercase text-gray-400 mb-2">Phase 03</h3>
                <h2 className="text-2xl font-medium tracking-tight">Incident Response</h2>
              </div>
              <div className="md:w-2/3">
                <p className="text-gray-600 leading-relaxed text-lg">High-pressure mitigation. The database is locked, memory is leaking, and latency is skyrocketing. You have 15 minutes to diagnose and stop the bleeding.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white text-black pt-16 pb-8 px-8 md:px-16">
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
