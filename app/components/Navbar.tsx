import { NAV_LINKS } from "../lib/constants";

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-black/70 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-center px-3 py-1 sm:px-6 sm:py-4">
        <nav className="grid grid-cols-3 gap-x-3 text-center text-sm text-neutral-300 sm:flex sm:flex-wrap sm:justify-center sm:gap-6">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="py-2 hover:text-white transition-colors sm:p-0"
            >
              {l.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
