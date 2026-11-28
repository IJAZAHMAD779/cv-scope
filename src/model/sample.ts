/**
 * Sample resume used for the phase-1 proof of concept and by the tests.
 * Content is fictional.
 */
import { DEFAULT_TEMPLATE_ID, type Resume } from "./resume";

export const sampleResume: Resume = {
  version: 1,
  template: DEFAULT_TEMPLATE_ID,
  basics: {
    name: "Alex Rivera",
    headline: "",
    email: "alex.rivera@example.com",
    phone: "(555) 234-5678",
    location: "Austin, TX",
    links: [
      { id: "link_1", label: "linkedin.com/in/alexrivera", url: "https://linkedin.com/in/alexrivera" },
      { id: "link_2", label: "github.com/arivera", url: "https://github.com/arivera" },
    ],
  },
  summary:
    "Software engineer with 4 years of experience building web platforms in TypeScript and Go, seeking a backend-focused role on a product team.",
  education: [
    {
      id: "edu_1",
      title: "B.S. in Computer Science",
      subtitle: "University of Texas at Austin",
      location: "Austin, TX",
      startDate: "2016",
      endDate: "2020",
      bullets: ["Relevant coursework: Distributed Systems, Databases, Compilers."],
    },
  ],
  skills: [
    { id: "skill_1", label: "Languages", items: ["TypeScript", "Go", "Python", "SQL"] },
    { id: "skill_2", label: "Tools", items: ["Postgres", "Redis", "Docker", "Kubernetes", "AWS"] },
    { id: "skill_3", label: "Practices", items: ["API design", "Observability", "Code review"] },
  ],
  experience: [
    {
      id: "exp_1",
      title: "Senior Software Engineer",
      subtitle: "Northwind Systems",
      location: "Austin, TX",
      startDate: "Jan 2023",
      endDate: "Present",
      bullets: [
        "Led the migration of the billing service to Go, cutting p95 latency from 420 ms to 90 ms.",
        "Designed an idempotent webhook pipeline that processes 2M events per day with zero duplicate charges.",
        "Mentored three engineers and introduced a review checklist that reduced escaped defects by 30%.",
      ],
    },
    {
      id: "exp_2",
      title: "Software Engineer",
      subtitle: "Contoso Data",
      location: "Remote",
      startDate: "Jul 2020",
      endDate: "Dec 2022",
      bullets: [
        "Built a TypeScript ingestion service that loads 400 GB of CSV data per week into Postgres.",
        "Introduced structured logging and tracing, reducing mean time to diagnose incidents from hours to minutes.",
        "Automated release checks in GitHub Actions, taking deploys from weekly to twice a day.",
      ],
    },
  ],
  projects: [
    {
      id: "proj_1",
      name: "OpenLedger",
      description:
        "Open-source double-entry bookkeeping API in Go with 900+ GitHub stars and 12 contributors.",
      url: "https://github.com/arivera/openledger",
    },
  ],
  customSections: [
    {
      id: "custom_1",
      title: "Activities",
      items: [
        "Volunteer instructor at a local Python bootcamp, teaching 60+ students since 2021.",
      ],
    },
  ],
  sectionOrder: ["summary", "education", "skills", "experience", "projects", "custom:custom_1"],
};

/**
 * Serialised once so the check below is cheap and stable. The template is left
 * out: switching PDF templates does not change a single word of the content, so
 * the sample must still be labelled as the sample afterwards.
 */
function contentJson(resume: Resume): string {
  const { template: _template, ...content } = resume;
  return JSON.stringify(content);
}

const SAMPLE_CONTENT_JSON = contentJson(sampleResume);

/**
 * True when the editor still holds the untouched sample. The UI uses this to
 * label sample content and to offer "start blank" without a scary confirmation.
 */
export function isSampleResume(resume: Resume): boolean {
  return contentJson(resume) === SAMPLE_CONTENT_JSON;
}
