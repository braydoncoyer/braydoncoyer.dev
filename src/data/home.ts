import type { ImageMetadata } from "astro";
import card1Bg from "../assets/projects/card-1-bg.png";
import card2Bg from "../assets/projects/card-2-bg.png";
import card3Bg from "../assets/projects/card-3-bg.png";
import cardShot from "../assets/projects/card-shot.png";

export type Project = {
  name: string;
  href: string;
  description: string;
  placeholder: boolean;
  bg: ImageMetadata;
  shotLeft: number;
  shotTop: number;
  shotWidth: number;
  shotHeight: number;
};

export const projects: readonly Project[] = [
  {
    name: "Lore",
    href: "https://www.lorenotes.com/",
    description: "Lore is a local-first notes app designed around writing.",
    placeholder: false,
    bg: card1Bg,
    shotLeft: 18,
    shotTop: 19,
    shotWidth: 235,
    shotHeight: 146,
  },
  {
    name: "Courtflow",
    href: "/projects",
    description:
      "Club management for pickleball clubs: an iOS app for players, a web admin for staff and a front desk scanner, with every club sealed off from every other.",
    placeholder: false,
    bg: card2Bg,
    shotLeft: 0,
    shotTop: 19,
    shotWidth: 225,
    shotHeight: 139,
  },
  {
    name: "Commit Your Code",
    href: "https://www.commityourcode.com/",
    description:
      "A web development conference for charity, the Commit Your Code Conference website was designed and built by me using Figma, Next.js and Tailwind CSS.",
    placeholder: true,
    bg: card3Bg,
    shotLeft: -43,
    shotTop: 19,
    shotWidth: 235,
    shotHeight: 146,
  },
];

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

export type TalkMedia =
  | { kind: "video"; host: string; image: string }
  | { kind: "audio"; host: "x"; date: string };

export type Talk = {
  title: string;
  venue: string;
  href: string | null;
  summary: string;
  media: TalkMedia | null;
};

export const talks: readonly Talk[] = [
  {
    title: "Behind the Scenes of Tailwind CSS",
    venue: "React Miami",
    href: "https://www.youtube.com/watch?v=mPcRf-wHOFQ",
    summary: "Ever peeked into Tailwind's source code?",
    media: { kind: "video", host: "youtube", image: "mPcRf-wHOFQ" },
  },
  {
    title: "How AI Changed My Workflow as a Frontend Engineer",
    venue: "TuxCare Stream",
    href: "https://www.youtube.com/watch?v=saFS_yVZ5o8",
    summary: "Braydon is a frontend engineer, and still cares about how the product feels.",
    media: { kind: "video", host: "youtube", image: "saFS_yVZ5o8" },
  },
  {
    title: "The Power of a Second Brain in a Developer’s Workflow",
    venue: "C3 Dev Fest",
    href: "https://gitnation.com/contents/the-power-of-a-second-brain-in-a-developers-workflow",
    summary: "Instead of using AI to solve a problem and forgetting the solution moments later…",
    media: {
      kind: "video",
      host: "gitnation",
      image: "the-power-of-a-second-brain-in-a-developers-workflow",
    },
  },
  {
    title: "Build a Devious Web Video Player in 4 Hours",
    venue: "CodeTV",
    href: "https://youtu.be/bF32laUxoK0",
    summary: "What could you create if you had 30 minutes to plan and 4 hours to build?",
    media: { kind: "video", host: "youtube", image: "bF32laUxoK0" },
  },
];

export const talkFixtures: readonly Talk[] = [
  {
    title: "FullStack <development /> Chat",
    venue: "Twitter Space",
    href: "https://x.com/shashiwhocodes/status/1620965070183305216",
    summary: "Twitter Space",
    media: { kind: "audio", host: "x", date: "Feb 2023" },
  },
  {
    title: "Live Link Previews with Next.js",
    venue: "Dallas Software Developer Meetup",
    href: null,
    summary: "",
    media: null,
  },
  {
    title: "Homeless to Software Developer! TailwindCSS Usage and Best Practices!",
    venue: "Commit Your Code: Ep9",
    href: "https://youtu.be/eQsedvVk9sE",
    summary: "Commit Your Code: Ep9",
    media: { kind: "video", host: "youtube", image: "eQsedvVk9sE" },
  },
];

export const footer = {
  copyright: "© Braydon Coyer, 2027",
  links: [
    { label: "𝕏", href: "https://twitter.com/BraydonCoyer" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/braydon-coyer/" },
    { label: "GitHub", href: "https://github.com/braydoncoyer" },
    { label: "LLM.txt", href: "/llms.txt" },
  ],
} as const;
