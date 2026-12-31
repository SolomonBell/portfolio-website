import ProjectCard, { type Project } from "../components/ui/ProjectCard";

const projects: Project[] = [
  {
    title: "Maintenance Booking System",
    description:
      "Automated maintenance booking system for a self-storage business, handling scheduling, intake, payments, and confirmations through a unified workflow.",
    skills: [
      "Pipedream",
      "Stripe API",
      "SendGrid",
      "Google Workspace APIs",
      "Webhooks",
      "Multi-System Orchestration",
      "Event-Driven Architecture",
    ],
    links: [
      {
        label: "GitHub",
        href: "https://github.com/SolomonBell/reliable-storage-script",
      },
      {
        label: "Video Walkthrough",
        href: "https://www.youtube.com/watch?v=v4nrowu-jsk",
      },
      {
        label: "Company Site",
        href: "https://www.reliablestorage.com/",
      },
    ],
    subtitle: "Client Project",
    image: "/images/maintenance-script.jpg",
    imageFit: "contain",
    collaborationHref: "https://www.reliablestorage.com/",
  },
  {
    title: "Moving Vehicle System",
    description:
      "Cloud automation platform managing the complete truck rental lifecycle for a self-storage company: bookings, payments, electronic leases, and automated SMS and email notifications.",
    skills: [
      "Google Apps Script",
      "DocuSeal API",
      "Twilio",
      "Serverless Backend",
      "State Machines",
      "Concurrency Control",
      "Job Scheduling",
    ],
    links: [
      {
        label: "GitHub",
        href: "https://github.com/SolomonBell/truck-script",
      },
      {
        label: "Video Walkthrough",
        href: "https://youtu.be/dwMCak1l98M",
      },
      {
        label: "Company Site",
        href: "https://www.reliablestorage.com/",
      },
    ],
    subtitle: "Client Project",
    image: "/images/maintenance-script.jpg",
    imageFit: "contain",
    collaborationHref: "https://www.reliablestorage.com/",
  },
  {
    title: "Software Factory",
    description:
      "Turns GitHub issues into tested, reviewed pull requests using separate AI agents to plan, build, and review each change, while I decide what merges.",
    skills: [
      "GitHub Actions",
      "Claude Code",
      "Codex",
      "Ruff",
      "Git",
      "Multi-Agent Systems",
      "CLI Development",
      "Fault Tolerance",
    ],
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
      "Test trading ideas in plain English, model transaction costs, and compare results with SPY on unseen data. I also verified 572 simulated trade fills against QuantConnect LEAN.",
    skills: [
      "Python",
      "QuantConnect LEAN",
      "SQLite",
      "Backtesting",
      "Statistical Analysis",
      "Docker",
      "Anthropic Claude API",
      "Pydantic",
      "pytest",
    ],
    links: [
      {
        label: "GitHub",
        href: "https://github.com/SolomonBell/strategy-foundry",
      },
      {
        label: "Research Results",
        href: "https://github.com/SolomonBell/strategy-foundry/blob/main/docs/stock-campaign.md",
      },
    ],
    subtitle: "Personal Project",
    image: "/images/strategy-foundry-preview.jpg",
  },
  {
    title: "DropletML",
    description:
      "Developing CNN-based crystallization phase classification for aerosol droplets as part of a four-person Senior Design team at Bucknell University.",
    skills: [
      "Computer Vision",
      "Machine Learning",
      "CNNs",
      "Image Classification",
      "PyQt",
      "Model Evaluation",
      "Video Processing",
      "Scientific Computing",
    ],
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
    title: "FirstStepStudy — Flashcards Platform",
    description:
      "Students turn PDF notes into flashcards, practice with spaced repetition, and get AI feedback on their answers. Teachers can share decks and track class progress.",
    skills: [
      "JavaScript",
      "Node.js",
      "Supabase",
      "PostgreSQL",
      "REST APIs",
      "Vercel Functions",
      "Railway",
      "HTML/CSS",
    ],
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
