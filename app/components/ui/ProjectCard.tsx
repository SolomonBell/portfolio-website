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
  collaboration?: "solo" | "collaborative";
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
      <div className="mt-1 flex flex-wrap content-start items-center justify-center gap-x-2 px-2 sm:px-5 gap-y-1 text-sm text-white/70">
        {project.subtitle}
        {project.collaboration === "collaborative" && (
          <a
            href={project.collaborationHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`${PILL} text-neutral-400 whitespace-nowrap hover:text-neutral-200 hover:border-white/30 transition`}
          >
            Built in Collaboration
          </a>
        )}
        {project.collaboration === "solo" && (
          <span className={`${PILL} text-neutral-400 whitespace-nowrap`}>
            Built Independently
          </span>
        )}
      </div>

      <div className="mt-3 px-4 sm:px-5">
        <p className="text-sm leading-relaxed text-neutral-300">
          {project.description}
        </p>
        {project.attribution && (
          <p className="mt-2 text-xs leading-snug text-neutral-400">
            {project.attribution}
          </p>
        )}
      </div>

      <ul className="mt-3 mb-4 flex flex-wrap content-start justify-center gap-1.5 px-4 sm:px-5">
        {project.skills.map((skill) => (
          <li key={skill} className={`${PILL} text-neutral-200`}>
            {skill}
          </li>
        ))}
      </ul>

      {(project.links.length > 0 || project.teamMembers) && (
        <div className="mx-4 mb-4 flex flex-wrap content-start justify-center gap-x-5 gap-y-1 border-t border-white/10 pt-3 text-sm sm:mx-5 sm:mb-5">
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
      )}
    </article>
  );
}
