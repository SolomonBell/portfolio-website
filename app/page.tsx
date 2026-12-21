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
// new closing prices. The weekday cron (vercel.json ->
// app/api/revalidate-investing) also marks it stale right after the
// market close, so the update doesn't wait for this 24-hour timer.
export const revalidate = 86400;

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
