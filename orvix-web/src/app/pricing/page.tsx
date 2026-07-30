import Link from "next/link";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-white text-black font-sans selection:bg-[#266DF0] selection:text-white flex flex-col">
      <header className="flex items-center justify-between px-8 md:px-16 py-6 sticky top-0 bg-white/90 backdrop-blur-sm z-50 border-b border-gray-100">
        <div className="font-bold text-xl tracking-tight flex items-center space-x-2">
          <Link href="/">// Orvix</Link>
        </div>
        <nav className="hidden md:flex items-center space-x-12 text-sm font-semibold tracking-wide uppercase">
          <Link href="/program" className="hover:text-gray-500 transition-colors">PROGRAM</Link>
          <Link href="/pricing" className="text-[#266DF0]">PRICING</Link>
          <Link href="/about" className="hover:text-gray-500 transition-colors">ABOUT</Link>
        </nav>
        <div>
          <Link href="/login" className="text-sm font-bold tracking-widest hover:text-[#266DF0] transition-colors uppercase flex items-center space-x-2">
            <span>LOG IN</span>
            <span>↗</span>
          </Link>
        </div>
      </header>
      
      <main className="flex-1 px-8 md:px-16 py-24 max-w-7xl mx-auto w-full">
        <div className="text-center mb-24">
          <h1 className="text-5xl md:text-6xl font-medium tracking-tight mb-6">Simple Pricing</h1>
          <p className="text-xl text-gray-600 max-w-lg mx-auto">Invest in your architectural intuition. No hidden fees.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 max-w-4xl mx-auto">
          <div className="border border-gray-100 p-10 md:p-12 hover:border-gray-200 transition-colors bg-white rounded-xl">
            <h3 className="text-sm font-bold uppercase tracking-widest mb-2 text-gray-500">Standard</h3>
            <div className="text-5xl font-medium tracking-tight mb-6">$29<span className="text-xl text-gray-400 font-normal">/mo</span></div>
            <p className="text-gray-600 mb-10 leading-relaxed">Perfect for individual engineers looking to level up their system design skills.</p>
            
            <ul className="space-y-4 mb-10 text-sm font-medium text-gray-700">
              <li className="flex items-center space-x-3"><span className="w-1.5 h-1.5 bg-gray-400 rounded-full"></span><span>Access to 50+ Core Scenarios</span></li>
              <li className="flex items-center space-x-3"><span className="w-1.5 h-1.5 bg-gray-400 rounded-full"></span><span>Staff Engineer Model Solutions</span></li>
              <li className="flex items-center space-x-3"><span className="w-1.5 h-1.5 bg-gray-400 rounded-full"></span><span>Personal Reflection Dashboard</span></li>
            </ul>

            <Link href="/signup" className="block w-full text-center bg-gray-50 text-gray-900 border border-gray-200 py-4 rounded-lg text-sm font-bold tracking-widest uppercase hover:bg-gray-100 transition-colors">
              Get Started
            </Link>
          </div>

          <div className="border-2 border-[#266DF0] bg-white p-10 md:p-12 shadow-[0_20px_50px_rgba(38,109,240,0.1)] rounded-xl relative">
            <div className="absolute top-0 right-8 transform -translate-y-1/2 bg-[#266DF0] text-white px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase">
              Most Popular
            </div>
            <h3 className="text-sm font-bold uppercase tracking-widest mb-2 text-[#266DF0]">Team</h3>
            <div className="text-5xl font-medium tracking-tight mb-6">$99<span className="text-xl text-gray-400 font-normal">/mo</span></div>
            <p className="text-gray-600 mb-10 leading-relaxed">For engineering teams standardizing their architectural decision-making.</p>
            
            <ul className="space-y-4 mb-10 text-sm font-medium text-gray-700">
              <li className="flex items-center space-x-3"><span className="w-1.5 h-1.5 bg-[#266DF0] rounded-full"></span><span>Everything in Standard</span></li>
              <li className="flex items-center space-x-3"><span className="w-1.5 h-1.5 bg-[#266DF0] rounded-full"></span><span>Team Discussions & Syncs</span></li>
              <li className="flex items-center space-x-3"><span className="w-1.5 h-1.5 bg-[#266DF0] rounded-full"></span><span>Custom Internal Scenarios</span></li>
            </ul>

            <Link href="/signup" className="block w-full text-center bg-[#266DF0] text-white py-4 rounded-lg text-sm font-bold tracking-widest uppercase hover:bg-blue-700 transition-colors shadow-[0_4px_14px_0_rgb(38,109,240,0.39)]">
              Start Free Trial
            </Link>
          </div>
        </div>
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
