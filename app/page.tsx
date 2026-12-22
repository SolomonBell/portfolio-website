import Navbar from "./components/Navbar";
import Hero from "./sections/Hero";
import About from "./sections/About";
import Projects from "./sections/Projects";
import Investing from "./sections/Investing";
import Certificates from "./sections/Certificates";
import Athletics from "./sections/Athletics";
import Contact from "./sections/Contact";

// Incremental Static Regeneration: the page is served as static HTML and
// rebuilt at most once a day, which is when the Investing section picks up
// new closing prices. The cron (vercel.json -> app/api/revalidate-investing)
// also marks it stale at 11:00 UTC Tuesday to Saturday, the morning after
// each trading day once the feed has published that day's prices, so the
// update doesn't wait for this 24-hour timer. The daily training sync
// (app/api/sync-training) does the same for the Athletics section.
export const revalidate = 86400;

// A rebuild waits out the price feed's per-minute limit (see
// app/lib/market-data/config.ts), so it can take a few minutes.
export const maxDuration = 300;

export default function Home() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-50">
      <Navbar />
      <Hero />
      <About />
      <Projects />
      <Investing />
      <Certificates />
      <Athletics />
      <Contact />
    </main>
  );
}
