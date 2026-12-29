export type ProjectLink = {
  label: string;
  href: string;
};

export type Project = {
  title: string;
  description: string;
  skills: string[];
  links: ProjectLink[];
  subtitle?: string;
  image?: string;
  imageFit?: "cover" | "contain";
  collaborationHref?: string;
  attribution?: string;
  teamMembers?: ProjectLink[];
};

const PILL =
  "text-xs px-2 py-0.5 rounded-full border border-white/15 bg-white/10";
const LINK =
  "text-white hover:text-neutral-300 underline underline-offset-4 decoration-white/30 hover:decoration-white/60 transition";

export default function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="row-span-6 grid grid-rows-subgrid w-[calc(100vw-5.5rem)] max-w-105 overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 sm:w-105">
      <div className="relative h-24 bg-white/5">
        {project.image && (
          <div
            className={`absolute inset-0 bg-center opacity-50 ${project.imageFit === "contain" ? "bg-white bg-contain bg-origin-content bg-no-repeat p-3" : "bg-cover"}`}
            style={{ backgroundImage: `url(${project.image})` }}
          />
        )}
      </div>

      <h3 className="px-4 pt-4 text-center sm:px-5 sm:pt-5 font-medium text-white">{project.title}</h3>
      <p className="mt-1 px-4 text-center text-sm text-white/70 sm:px-5">
        {project.collaborationHref ? (
          <a
            href={project.collaborationHref}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-neutral-200 transition"
          >
            {project.subtitle}
          </a>
        ) : (
          project.subtitle
        )}
      </p>

      <p className="mt-3 px-4 text-sm leading-relaxed text-neutral-300 sm:px-5">
        {project.description}
      </p>

      <ul className="mt-3 mb-4 flex flex-wrap content-start justify-center gap-1.5 px-4 sm:px-5">
        {project.skills.map((skill) => (
          <li key={skill} className={`${PILL} text-neutral-200`}>
            {skill}
          </li>
        ))}
      </ul>

      <div className="mx-4 mb-4 border-t border-white/10 pt-3 sm:mx-5 sm:mb-5">
        <div className={`flex flex-wrap justify-center gap-y-1 ${project.teamMembers ? "gap-x-3 text-xs leading-5" : "gap-x-5 text-sm"}`}>
          {project.teamMembers && <span className="text-white/60">Team</span>}
          {[...project.links, ...(project.teamMembers ?? [])].map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK}
            >
              {link.label}
            </a>
          ))}
        </div>
        {project.attribution && (
          <p className="mt-3 text-center text-xs leading-snug text-neutral-400">
            {project.attribution}
          </p>
        )}
      </div>
    </article>
  );
}
