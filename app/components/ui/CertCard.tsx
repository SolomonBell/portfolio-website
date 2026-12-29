export type Certificate = {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  skills: string[];
};

export default function CertCard({ cert }: { cert: Certificate }) {
  return (
    <article className="row-span-4 grid grid-rows-subgrid w-[calc(100vw-5.5rem)] max-w-105 overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 sm:w-105">
      <div className="relative h-24 bg-white/5">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-50"
          style={{ backgroundImage: `url('${cert.image}')` }}
        />
      </div>
      <h3 className="px-4 pt-4 text-center sm:px-5 sm:pt-5 font-medium text-white">{cert.title.replace("\n", " ")}</h3>
      <p className="mt-1 px-4 text-center sm:px-5 text-sm text-white/70">{cert.subtitle}</p>
      <ul className="mt-3 mb-4 flex flex-wrap content-start justify-center gap-1.5 px-4 sm:mb-5 sm:px-5">
        {cert.skills.map((skill) => (
          <li
            key={skill}
            className="text-xs px-2 py-0.5 rounded-full border border-white/15 bg-white/10 text-neutral-200"
          >
            {skill}
          </li>
        ))}
      </ul>
    </article>
  );
}
