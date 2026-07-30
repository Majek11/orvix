import Link from "next/link";
import Image from "next/image";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-black font-sans selection:bg-[#266DF0] selection:text-white flex flex-col">
      {/* Navbar */}
      <header className="flex items-center justify-between px-8 md:px-16 py-6 sticky top-0 bg-white/90 backdrop-blur-sm z-50">
        <div className="font-bold text-xl tracking-tight flex items-center space-x-2">
          <span>// Orvix</span>
        </div>
        <nav className="hidden md:flex items-center space-x-12 text-sm font-semibold tracking-wide uppercase">
          <Link href="/program" className="hover:text-gray-500 transition-colors">PROGRAM</Link>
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

      {/* Main Hero Area */}
      <main className="flex flex-col md:flex-row pb-12">
        <div className="flex-1 flex flex-col justify-center px-8 md:px-16 py-20 bg-white">
          <div className="max-w-2xl">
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
        </div>

        <div className="flex-1 relative min-h-[400px] md:min-h-[600px] flex items-center justify-center p-8">
          <Image 
            src="/hero-graphic.png" 
            alt="Abstract graphic with toggle switch and cursor" 
            width={800} 
            height={800}
            className="w-full h-auto max-w-[85%] object-contain opacity-90"
            priority
          />
        </div>
      </main>

      {/* Stats & Logo Carousel Strip */}
      <div className="flex flex-col md:flex-row bg-[#FAFAFA] border-y border-gray-100 overflow-hidden">
        <div className="px-8 md:px-16 py-10 flex items-center space-x-6 w-full md:w-1/4 shrink-0">
          <div className="flex -space-x-4">
            <div className="w-10 h-10 rounded-full border-2 border-white bg-gray-200"></div>
            <div className="w-10 h-10 rounded-full border-2 border-white bg-gray-300"></div>
            <div className="w-10 h-10 rounded-full border-2 border-white bg-gray-400"></div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight">10k+</div>
            <div className="text-[10px] font-bold uppercase tracking-widest mt-1 text-gray-500">engineers</div>
          </div>
        </div>
        <div className="px-8 md:px-12 py-10 flex flex-col justify-center w-full md:w-1/4 shrink-0 border-t md:border-t-0 md:border-l border-gray-100">
          <div className="text-2xl font-bold tracking-tight">50+</div>
          <div className="text-[10px] font-bold uppercase tracking-widest mt-1 text-gray-500">scenarios</div>
        </div>
        <div className="px-8 md:px-12 py-10 flex flex-col justify-center w-full md:w-1/4 shrink-0 border-t md:border-t-0 md:border-l border-gray-100">
          <div className="text-2xl font-bold tracking-tight">500+</div>
          <div className="text-[10px] font-bold uppercase tracking-widest mt-1 text-gray-500">companies</div>
        </div>
        
        <div className="flex items-center overflow-hidden relative w-full md:w-1/4 shrink-0 border-t md:border-t-0 md:border-l border-gray-100 py-10 md:py-0">
          <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[#FAFAFA] to-transparent z-10"></div>
          <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#FAFAFA] to-transparent z-10"></div>
          <div className="flex whitespace-nowrap animate-[marquee_10s_linear_infinite] items-center space-x-12 text-xl font-bold italic text-gray-300 px-4">
            <span>stripe</span>
            <span>vercel</span>
            <span>linear</span>
            <span>stripe</span>
            <span>vercel</span>
            <span>linear</span>
          </div>
        </div>
      </div>

      {/* Section: How it Works */}
      <section className="py-24 bg-white">
        <div className="px-8 md:px-16 flex flex-col md:flex-row items-end justify-between mb-20 max-w-7xl mx-auto w-full">
          <h2 className="text-4xl md:text-5xl font-medium tracking-tight max-w-2xl leading-[1.1]">
            Stop coding. <br/>Start deciding.
          </h2>
          <p className="text-lg text-gray-500 max-w-sm mt-6 md:mt-0">
            We give you the context, you make the architecture decisions. No boilerplate, no setup. Just pure engineering problem-solving.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 px-8 md:px-16 max-w-7xl mx-auto w-full">
          <div>
            <div className="text-gray-300 text-sm font-bold tracking-widest mb-6">01</div>
            <h3 className="text-lg font-bold tracking-tight mb-4">Read The Brief</h3>
            <p className="text-gray-600 leading-relaxed">You are given a realistic business problem, a failing system, or a scaling challenge. No code, just raw context.</p>
          </div>
          <div>
            <div className="text-gray-300 text-sm font-bold tracking-widest mb-6">02</div>
            <h3 className="text-lg font-bold tracking-tight mb-4">Design the Solution</h3>
            <p className="text-gray-600 leading-relaxed">Weigh the trade-offs. Should you use Kafka or SQS? A monolith or microservices? Write your technical reflection.</p>
          </div>
          <div>
            <div className="text-gray-300 text-sm font-bold tracking-widest mb-6">03</div>
            <h3 className="text-lg font-bold tracking-tight mb-4">Compare & Grow</h3>
            <p className="text-gray-600 leading-relaxed">See how Staff and Principal engineers solved the exact same problem. Learn the actual mental models they used.</p>
          </div>
        </div>
      </section>

      {/* Feature Highlight Section */}
      <section className="py-24 bg-[#FAFAFA]">
        <div className="px-8 md:px-16 max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between">
          <div className="flex-1 md:pr-24 mb-16 md:mb-0">
            <h2 className="text-4xl md:text-5xl font-medium tracking-tight leading-[1.1] mb-8">
              Master the unwritten rules of software design.
            </h2>
            <p className="text-lg text-gray-600 leading-relaxed">
              Writing code is the easy part. The hard part is knowing what to write. Orvix immerses you in the exact architectural challenges faced by senior engineers, forcing you to develop the intuition required to scale systems without writing a single line of code.
            </p>
          </div>
          <div className="flex-1 grid grid-cols-2 gap-x-12 gap-y-16 w-full">
            <div>
              <span className="font-bold text-sm tracking-widest uppercase text-[#266DF0] block mb-2">01</span>
              <span className="font-semibold text-lg tracking-tight">System Design</span>
            </div>
            <div>
              <span className="font-bold text-sm tracking-widest uppercase text-[#266DF0] block mb-2">02</span>
              <span className="font-semibold text-lg tracking-tight">Trade-off Analysis</span>
            </div>
            <div>
              <span className="font-bold text-sm tracking-widest uppercase text-[#266DF0] block mb-2">03</span>
              <span className="font-semibold text-lg tracking-tight">Incident Response</span>
            </div>
            <div>
              <span className="font-bold text-sm tracking-widest uppercase text-[#266DF0] block mb-2">04</span>
              <span className="font-semibold text-lg tracking-tight">Architecture</span>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-24 bg-white">
        <div className="px-8 md:px-16 mb-20 max-w-7xl mx-auto w-full">
          <h2 className="text-4xl md:text-5xl font-medium tracking-tight max-w-2xl leading-[1.1]">
            Trusted by engineers worldwide.
          </h2>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-16 px-8 md:px-16 max-w-7xl mx-auto w-full">
          <div>
            <div className="text-[#266DF0] text-3xl font-serif mb-6 leading-none">"</div>
            <p className="text-lg leading-relaxed mb-8 text-gray-800 font-medium">
              Orvix completely changed how I approach system design. Before, I was just writing code. Now, I am actively thinking about the architecture and trade-offs before touching my keyboard.
            </p>
            <div className="flex items-center space-x-4">
              <Image src="https://i.pravatar.cc/150?u=a042581f4e29026024d" alt="Alex Chen" width={48} height={48} className="rounded-full bg-gray-100" />
              <div>
                <div className="font-bold text-sm">Alex Chen</div>
                <div className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Backend @ Stripe</div>
              </div>
            </div>
          </div>
          
          <div>
            <div className="text-[#266DF0] text-3xl font-serif mb-6 leading-none">"</div>
            <p className="text-lg leading-relaxed mb-8 text-gray-800 font-medium">
              The scenarios are shockingly realistic. It feels exactly like the post-mortems and architecture planning meetings we have internally. An absolute must for any growing developer.
            </p>
            <div className="flex items-center space-x-4">
              <Image src="https://i.pravatar.cc/150?u=a042581f4e29026704d" alt="Sarah Jenkins" width={48} height={48} className="rounded-full bg-gray-100" />
              <div>
                <div className="font-bold text-sm">Sarah Jenkins</div>
                <div className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Staff @ Vercel</div>
              </div>
            </div>
          </div>
          
          <div>
            <div className="text-[#266DF0] text-3xl font-serif mb-6 leading-none">"</div>
            <p className="text-lg leading-relaxed mb-8 text-gray-800 font-medium">
              I used to freeze during system design interviews. Practicing with Orvix gave me the mental models to confidently discuss trade-offs and elegantly defend my technical decisions.
            </p>
            <div className="flex items-center space-x-4">
              <Image src="https://i.pravatar.cc/150?u=a04258114e29026702d" alt="David Okonkwo" width={48} height={48} className="rounded-full bg-gray-100" />
              <div>
                <div className="font-bold text-sm">David Okonkwo</div>
                <div className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Senior Dev @ Linear</div>
              </div>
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

      {/* Inline styles for custom marquee animation */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes marquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
      `}} />
    </div>
  );
}
