import ProjectCard, { type Project } from "../components/ui/ProjectCard";

const projects: Project[] = [
  {
    title: "Maintenance Booking System",
    description:
      "Automated maintenance booking system for a self-storage business, handling scheduling, intake, payments, and confirmations through a unified workflow.",
    skills: [
      "Google Apps Script",
      "Pipedream",
      "Stripe API",
      "DocuSeal API",
      "SendGrid",
      "Google Workspace APIs",
      "Webhooks",
      "Multi-System Orchestration",
      "Event-Driven Architecture",
      "Serverless Backend",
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
      "Pipedream",
      "Stripe API",
      "DocuSeal API",
      "Twilio",
      "SendGrid",
      "Google Workspace",
      "Webhooks",
      "Event-Driven",
      "Serverless",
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
      "Python",
      "GitHub Actions",
      "Claude Code",
      "Codex",
      "pytest",
      "Ruff",
      "Git",
    ],
    links: [
      {
        label: "GitHub",
        href: "https://github.com/SolomonBell/software-factory",
      },
    ],
    subtitle: "Personal Project",
    image: "/images/software-factory-preview.jpg",
    attribution:
      "I set the goals, operating policies, and approval boundaries, and used Claude Code and Codex for the implementation.",
  },
  {
    title: "Strategy Foundry",
    description:
      "AI-assisted quantitative research platform that turns natural-language trading ideas into algorithmic strategies through automated generation, LEAN backtesting, and benchmark scoring.",
    skills: [
      "Python",
      "LEAN Engine",
      "QuantConnect",
      "Docker",
      "Anthropic Claude API",
      "Claude Code",
      "Pydantic",
      "pytest",
      "Ruff",
      "Git",
      "CLI Development",
      "Prompt Engineering",
    ],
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
      "Developing CNN-based crystallization phase classification for aerosol droplets as part of a four-person Senior Design team at Bucknell University.",
    skills: [
      "Python",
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
      "Building on a previous Senior Design team's UI/UX and droplet detection/tracking system.",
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
      "Spaced-repetition web app for multi-user classrooms with shared decks, AI grading, flashcard generation, and session analytics with CSV export.",
    skills: [
      "JavaScript",
      "Node.js",
      "Supabase",
      "REST APIs",
      "Spaced Repetition",
      "Analytics",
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
        href: "https://github.com/SolomonBell/flashcards-app",
      },
    ],
    subtitle: "Personal Project",
    image: "/images/flashcards-preview.jpg",
    collaborationHref: "https://www.downtownschoolseattle.org/",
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
