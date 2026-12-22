import Image from "next/image";

export default function About() {
  return (
    <section
      id="about"
      className="mx-auto max-w-5xl px-6 py-16 border-t border-white/10"
    >
      <h2 className="text-2xl font-semibold tracking-tight text-center">
        About
      </h2>

      <div className="mt-6 grid gap-10 md:grid-cols-[180px_1fr] md:items-center">
        <div className="relative h-44 w-44 overflow-hidden rounded-2xl border border-white/10 mx-auto md:mx-0">
          <Image
            src="/images/headshot.jpg"
            alt="Photo of Solomon Bell"
            fill
            className="object-cover object-center-15%"
            priority
          />
        </div>

        <div>
          <div className="space-y-4 text-neutral-300 leading-relaxed">
            <p className="indent-8">
              I build software systems that model, analyze, and solve complex real-world problems
              using mathematics, data, and computation.
            </p>

            <p className="indent-8">
              I would love to help develop and refine your products. If you are interested, let&apos;s{" "}
              <a
                href="mailto:solomon@satchsol.com"
                className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-white/70 transition"
              >
                set up a call
              </a>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
