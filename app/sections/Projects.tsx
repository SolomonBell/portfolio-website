import ProjectCard, { type Project } from "../components/ui/ProjectCard";

const projects: Project[] = [
  {
    title: "Reliable Storage",
    subtitle: "Software Engineering Internship",
    description:
      "As the sole developer, I automated maintenance bookings for seven locations and vehicle rentals for four. I wrote 49 regression tests for the rental workflow.",
    skills: ["Google Apps Script", "Stripe", "DocuSeal", "Twilio"],
    links: [
      {
        label: "Maintenance code",
        href: "https://github.com/SolomonBell/maintenance-script",
      },
      {
        label: "Maintenance demo",
        href: "https://www.youtube.com/watch?v=v4nrowu-jsk",
      },
      {
        label: "Rental code",
        href: "https://github.com/SolomonBell/vehicle-script",
      },
      {
        label: "Rental demo",
        href: "https://youtu.be/dwMCak1l98M",
      },
    ],
    image: "/images/maintenance-script.jpg",
    imageFit: "contain",
    collaborationHref: "https://www.reliablestorage.com/",
  },
  {
    title: "Software Factory",
    description:
      "I set the rules for AI agents that plan, code, and test changes from GitHub issues. I review the pull requests and decide what merges.",
    skills: ["Python", "GitHub Actions", "Claude Code", "Codex"],
    links: [
      {
        label: "GitHub",
        href: "https://github.com/SolomonBell/software-factory",
      },
    ],
    subtitle: "Personal Project",
    image: "/images/software-factory-preview.jpg",
  },
  {
    title: "Strategy Foundry",
    description:
      "Turns a trading idea written in plain English into a strategy, backtests it in QuantConnect LEAN, and compares its performance with a benchmark.",
    skills: ["Python", "QuantConnect LEAN", "Docker", "Claude API"],
    links: [
      {
        label: "GitHub",
        href: "https://github.com/SolomonBell/strategy-foundry",
      },
    ],
    subtitle: "Personal Project",
    image: "/images/strategy-foundry-preview.jpg",
  },
  {
    title: "DropletML",
    description:
      "Our team is designing a tool to detect when droplets change crystallization phases in microscopy videos. I compared model options and helped plan how to test them.",
    skills: ["Computer Vision", "CNNs", "Model Evaluation"],
    links: [],
    subtitle: "Senior Design Project",
    image: "/images/dropletml-preview.jpg",
    collaborationHref: "https://www.bucknell.edu/",
    attribution:
      "Builds on a prior team's UI/UX and droplet detection/tracking.",
    teamMembers: [
      {
        label: "Alex Searle",
        href: "https://www.linkedin.com/in/scott-alex-searle/",
      },
      {
        label: "Avery Hood",
        href: "https://www.linkedin.com/in/avery-hood-b47660290/",
      },
      {
        label: "Sumit Dhar",
        href: "https://www.linkedin.com/in/sumit-dhar1/",
      },
    ],
  },
  {
    title: "Flashcards Platform",
    description:
      "Students can turn PDFs into shared decks, practice with spaced repetition, and track their progress across study sessions.",
    skills: ["JavaScript", "Node.js", "Supabase"],
    links: [
      {
        label: "Live Site",
        href: "https://firststepstudy.com",
      },
      {
        label: "GitHub",
        href: "https://github.com/SolomonBell/flashcard-platform",
      },
    ],
    subtitle: "Personal Project",
    image: "/images/flashcards-preview.jpg",
    imageFit: "contain",
  },
];

export default function Projects() {
  return (
    <section
      id="projects"
      className="mx-auto max-w-5xl px-6 py-16 border-t border-white/10"
    >
      <h2 className="text-2xl font-semibold tracking-tight text-center">
        Projects
      </h2>

      {/* Cards share these rows, so each part lines up across the row. */}
      <div className="mt-8 grid grid-flow-col auto-cols-max grid-rows-[repeat(6,auto)] gap-x-4 overflow-x-auto pb-2 sm:gap-x-6">
        {projects.map((project) => (
          <ProjectCard key={project.title} project={project} />
        ))}
      </div>
    </section>
  );
}
