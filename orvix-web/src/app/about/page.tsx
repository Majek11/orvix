import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white text-black font-sans selection:bg-[#266DF0] selection:text-white flex flex-col">
      <header className="flex items-center justify-between px-8 md:px-16 py-6 sticky top-0 bg-white/90 backdrop-blur-sm z-50 border-b border-gray-100">
        <div className="font-bold text-xl tracking-tight flex items-center space-x-2">
          <Link href="/">// Orvix</Link>
        </div>
        <nav className="hidden md:flex items-center space-x-12 text-sm font-semibold tracking-wide uppercase">
          <Link href="/program" className="hover:text-gray-500 transition-colors">PROGRAM</Link>
          <Link href="/pricing" className="hover:text-gray-500 transition-colors">PRICING</Link>
          <Link href="/about" className="text-[#266DF0]">ABOUT</Link>
        </nav>
        <div>
          <Link href="/login" className="text-sm font-bold tracking-widest hover:text-[#266DF0] transition-colors uppercase flex items-center space-x-2">
            <span>LOG IN</span>
            <span>↗</span>
          </Link>
        </div>
      </header>
      
      <main className="flex-1">
        <section className="px-8 md:px-16 py-24 md:py-32">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-5xl md:text-7xl font-medium tracking-tight mb-8">Engineering is intent.</h1>
            <p className="text-xl text-gray-600 leading-relaxed max-w-2xl mx-auto">
              We built Orvix because we realized that the gap between a mid-level engineer and a staff engineer wasn't syntax knowledge—it was architectural intuition. 
            </p>
          </div>
        </section>

        <section className="px-8 md:px-16 py-24 max-w-4xl mx-auto">
          <h2 className="text-3xl font-medium tracking-tight mb-8">Our Philosophy</h2>
          <div className="space-y-8 text-lg text-gray-700 leading-relaxed">
            <p>
              Most platforms teach you how to write code. They give you a blank editor, a failing unit test, and tell you to make the green light appear. This is great for learning languages, but terrible for learning engineering.
            </p>
            <p>
              Real engineering is messy. It's dealing with a postgres database that is locking because an upstream service is retrying too aggressively. It's deciding between scaling up a monolith or breaking off a microservice when your team only has 3 people.
            </p>
            <p className="font-medium text-black border-l-4 border-[#266DF0] pl-6 py-2 text-xl">
              We focus purely on the unwritten rules, trade-offs, and mental models of senior engineering.
            </p>
          </div>
        </section>
      </main>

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
