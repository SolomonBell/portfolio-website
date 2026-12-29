export type Certificate = {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  skills: string[];
};

export default function CertCard({ cert }: { cert: Certificate }) {
  return (
    <article className="flex w-[calc(100vw-5.5rem)] max-w-105 shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 sm:w-105">
      <div className="relative h-24 shrink-0 bg-white/5">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-50"
          style={{ backgroundImage: `url('${cert.image}')` }}
        />
      </div>
      <div className="p-4 sm:p-5">
        <h3 className="text-center font-medium text-white">{cert.title.replace("\n", " ")}</h3>
        <p className="mt-1 text-center text-sm text-white/70">{cert.subtitle}</p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {cert.skills.map((skill) => (
            <li
              key={skill}
              className="text-xs px-2 py-0.5 rounded-full border border-white/15 bg-white/10 text-neutral-200"
            >
              {skill}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
