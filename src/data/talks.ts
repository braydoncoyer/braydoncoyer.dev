export type TalkMedia =
  | { kind: "video"; host: string; image: string }
  | { kind: "audio"; host: "x"; date: string };

export type TalkAppearance = {
  venue: string;
  href: string;
  media: TalkMedia;
};

export type Talk = {
  title: string;
  venue: string;
  href: string | null;
  summary: string;
  media: TalkMedia | null;
  year?: number | null;
  appearances?: readonly TalkAppearance[];
};

export type TalkYearGroup<T extends { year?: number | null }> = {
  year: number | null;
  talks: T[];
};

export function groupTalksByYear<T extends { year?: number | null }>(
  talks: readonly T[],
): TalkYearGroup<T>[] {
  const dated = new Map<number, T[]>();
  const undated: T[] = [];
  for (const talk of talks) {
    if (talk.year == null) {
      undated.push(talk);
      continue;
    }
    const group = dated.get(talk.year) ?? [];
    group.push(talk);
    dated.set(talk.year, group);
  }
  const years = [...dated.keys()].sort((a, b) => b - a);
  return [
    ...years.map((year) => ({ year, talks: dated.get(year) ?? [] })),
    ...(undated.length ? [{ year: null, talks: undated }] : []),
  ];
}

export const talksAndPresentations: readonly Talk[] = [
  {
    title: "Behind the Scenes of Tailwind CSS",
    venue: "Stir Trek 2025, React Miami 2026",
    href: "https://www.youtube.com/watch?v=mPcRf-wHOFQ",
    summary:
      "Ever peeked into Tailwind's source code? You'll see exactly how thousands of utility classes get generated, the purging techniques that scan your templates to slash bundle sizes, and how JIT compilation delivers unlimited arbitrary values without tanking performance.",
    media: { kind: "video", host: "youtube", image: "mPcRf-wHOFQ" },
    year: 2026,
    appearances: [
      {
        venue: "React Miami 2026",
        href: "https://www.youtube.com/watch?v=mPcRf-wHOFQ",
        media: { kind: "video", host: "youtube", image: "mPcRf-wHOFQ" },
      },
      {
        venue: "Stir Trek 2025",
        href: "https://youtu.be/qx_t3uae1o4?si=uvU6dITj1UjbBELf",
        media: { kind: "video", host: "youtube", image: "qx_t3uae1o4" },
      },
    ],
  },
  {
    title: "What's New in Tailwind CSS v4?",
    venue: "Commit Your Code '24",
    href: "https://www.youtube.com/live/Ils_dA_fHmY?si=Jk-2MDczcxbE95La&t=15711",
    summary:
      "Tailwind CSS v4 brings numerous enhancements to the developer experience. In this session, we'll explore the key changes and new features to help you prepare for the official release of v4.",
    media: { kind: "video", host: "youtube", image: "Ils_dA_fHmY" },
    year: 2024,
  },
  {
    title: "The Power of a Second Brain in a Developer's Workflow",
    venue: "C3 Conf",
    href: "https://gitnation.com/contents/the-power-of-a-second-brain-in-a-developers-workflow",
    summary:
      "Instead of using AI to solve a problem and forgetting the solution moments later, use a Second Brain to enhance memory retention and discover related information in context of your past experiences.",
    media: {
      kind: "video",
      host: "gitnation",
      image: "the-power-of-a-second-brain-in-a-developers-workflow",
    },
    year: 2024,
  },
  {
    title: "Choosing Blog Topics and Boosting Content with SEO",
    venue: "THAT Conference",
    href: "https://www.youtube.com/watch?v=VS01DHSnGV0&t",
    summary:
      "Learn the art of selecting high-traffic article topics and mastering effective writing and formatting techniques to maximize engagement and readership.",
    media: { kind: "video", host: "youtube", image: "VS01DHSnGV0" },
    year: 2024,
  },
  {
    title: "The Nest Big Thing in CSS: An Introduction to Native Class Nesting",
    venue: "Dallas Software Developer Meetup",
    href: "https://www.youtube.com/watch?v=4lNEn9bY-GE",
    summary:
      "Let's explore native class nesting in CSS! We'll cover the fundamentals of nesting, its benefits, and browser support.",
    media: { kind: "video", host: "youtube", image: "4lNEn9bY-GE" },
    year: 2023,
  },
  {
    title: "Reactivity Without the Headache - An Introduction to Angular Signals",
    venue: "Lunch & Learn",
    href: null,
    summary:
      "Learn how Angular Signals introduce a new reactive way to track state across your application. We'll refactor real code to use this new reactive pattern to simplify and minimize the codebase.",
    media: null,
    year: null,
  },
  {
    title: "Application Confidence - An Introduction to Testing React",
    venue: "Dallas Software Developer Meetup",
    href: null,
    summary:
      "An introducing to testing React Applications with the React Testing Library!",
    media: null,
    year: null,
  },
  {
    title: "Live Link Previews with Next.js",
    venue: "Dallas Software Developer Meetup",
    href: null,
    summary:
      "Learn how to display a preview of an externally linked site in your Next.js application!",
    media: null,
    year: null,
  },
  {
    title: "FullStack <development /> Chat",
    venue: "Twitter Space",
    href: "https://x.com/shashiwhocodes/status/1620965070183305216",
    summary:
      "I was invited by a Shashi Lo to be a speaker on his Twitter Space discussing Fullstack development.",
    media: { kind: "audio", host: "x", date: "Feb 2023" },
    year: 2023,
  },
];

export const videosAndPodcasts: readonly Talk[] = [
  {
    title: "How AI Changed My Workflow as a Frontend Engineer",
    venue: "TuxCare Livestream",
    href: "https://www.youtube.com/watch?v=saFS_yVZ5o8",
    summary: "How AI Changed My Workflow as a Frontend Engineer",
    media: { kind: "video", host: "youtube", image: "saFS_yVZ5o8" },
    year: 2026,
  },
  {
    title: "Build a Devious Web Video Player in 4 Hours",
    venue: "Web Dev Challenge",
    href: "https://youtu.be/bF32laUxoK0?si=UW3OGEQ4dYVSzhBV",
    summary: "Build a Devious Web Video Player in 4 Hours",
    media: { kind: "video", host: "youtube", image: "bF32laUxoK0" },
    year: 2025,
  },
  {
    title:
      "Homeless to Software Developer! TailwindCSS Usage and Best Practices!",
    venue: "Commit Your Code: Ep9",
    href: "https://youtu.be/eQsedvVk9sE?si=11dVYMIoHl-R85o4",
    summary:
      "Homeless to Software Developer! TailwindCSS Usage and Best Practices!",
    media: { kind: "video", host: "youtube", image: "eQsedvVk9sE" },
    year: 2023,
  },
];

export const talks: readonly Talk[] = [
  ...talksAndPresentations,
  ...videosAndPodcasts,
];

export const homeTalks: readonly Talk[] = [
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
    summary:
      "Braydon is a frontend engineer, and still cares about how the product feels.",
    media: { kind: "video", host: "youtube", image: "saFS_yVZ5o8" },
  },
  {
    title: "The Power of a Second Brain in a Developer’s Workflow",
    venue: "C3 Dev Fest",
    href: "https://gitnation.com/contents/the-power-of-a-second-brain-in-a-developers-workflow",
    summary:
      "Instead of using AI to solve a problem and forgetting the solution moments later…",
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
    summary:
      "What could you create if you had 30 minutes to plan and 4 hours to build?",
    media: { kind: "video", host: "youtube", image: "bF32laUxoK0" },
  },
];
