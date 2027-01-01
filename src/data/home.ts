import card1Bg from "../assets/projects/card-1-bg.png";
import card2Bg from "../assets/projects/card-2-bg.png";
import card3Bg from "../assets/projects/card-3-bg.png";
import cardShot from "../assets/projects/card-shot.png";

export const projects = [
  {
    name: "Why Lore Exists",
    bg: card1Bg,
    shotLeft: 18,
    shotTop: 19,
    shotWidth: 235,
    shotHeight: 146,
  },
  {
    name: "Why Lore Exists",
    bg: card2Bg,
    shotLeft: 0,
    shotTop: 19,
    shotWidth: 225,
    shotHeight: 139,
  },
  {
    name: "Why Lore Exists",
    bg: card3Bg,
    shotLeft: -43,
    shotTop: 19,
    shotWidth: 235,
    shotHeight: 146,
  },
] as const;

export const projectShot = cardShot;

export const companyIds = [
  "major-4-apps",
  "projekt202",
  "cognizant",
  "logicgate",
] as const;

export type CompanyId = (typeof companyIds)[number];

export type Company = {
  id: CompanyId;
  name: string;
  years: string;
  intro: string;
  role: string;
  link: string;
  did: string;
  focus: string;
};

export const companies: readonly Company[] = [
  {
    id: "major-4-apps",
    name: "Major 4 Apps",
    years: "2018–2019",
    intro: "once the",
    role: "founder",
    link: "of",
    did: "where I built and shipped",
    focus: "iOS and Android apps",
  },
  {
    id: "projekt202",
    name: "projekt202",
    years: "2018–2019",
    intro: "once a",
    role: "UI developer",
    link: "at",
    did: "where I helped build a reusable",
    focus: "component library",
  },
  {
    id: "cognizant",
    name: "Cognizant",
    years: "2019–2021",
    intro: "once a",
    role: "fullstack developer",
    link: "at",
    did: "where I led teams and trained",
    focus: "hundreds of devs",
  },
  {
    id: "logicgate",
    name: "LogicGate",
    years: "2022–now",
    intro: "a",
    role: "creative engineer",
    link: "at",
    did: "where I’m helping shape the future of",
    focus: "GRC",
  },
];

export const currentCompanyId: CompanyId = "logicgate";

const current = companies.find((company) => company.id === currentCompanyId);
if (!current) {
  throw new Error(`Missing current company ${currentCompanyId}`);
}
export const currentCompany = current;

export const talks = [
  {
    title: "Behind the Scenes of Tailwind CSS",
    venue: "React Miami",
    href: "https://www.youtube.com/watch?v=mPcRf-wHOFQ",
    youtube: true,
  },
  {
    title: "How AI Changed My Workflow as a Frontend Engineer",
    venue: "TuxCare Stream",
    href: "https://www.youtube.com/watch?v=saFS_yVZ5o8",
    youtube: false,
  },
  {
    title: "The Power of a Second Brain in a Developer’s Workflow",
    venue: "C3 Dev Fest",
    href: "https://gitnation.com/contents/the-power-of-a-second-brain-in-a-developers-workflow",
    youtube: false,
  },
  {
    title: "Build a Devious Web Video Player in 4 Hours",
    venue: "CodeTV",
    href: "https://youtu.be/bF32laUxoK0",
    youtube: true,
  },
] as const;

export const footer = {
  copyright: "© Braydon Coyer, 2027",
  lines: [
    "24,983 visitors this month / 100,872 this year",
    "983 calories burned today / last activity was pickleball",
    "5.3 hours of sleep last night / 52 sleep score",
    "Last commit $95dk5l / 4 days ago",
  ],
  links: [
    { label: "𝕏", href: "https://twitter.com/BraydonCoyer" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/braydon-coyer/" },
    { label: "GitHub", href: "https://github.com/braydoncoyer" },
    { label: "LLM.txt", href: "/llms.txt" },
  ],
} as const;
