export type TalkMedia =
  | { kind: "video"; host: string; image: string }
  | { kind: "audio"; host: "x"; date: string };

export type TalkAppearance = {
  venue: string;
  href: string;
  media: TalkMedia;
};

export type Talk = {
  id: string;
  title: string;
  venue: string;
  homeVenue?: string;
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
    id: "behind-the-scenes",
    title: "Behind the Scenes of Tailwind CSS",
    venue: "Stir Trek 2025, React Miami 2026",
    homeVenue: "React Miami",
    href: "https://www.youtube.com/watch?v=mPcRf-wHOFQ",
    summary:
      "Ever peeked into Tailwind’s source code? You’ll see exactly how thousands of utility classes get generated, the purging techniques that scan your templates to slash bundle sizes, and how JIT compilation delivers unlimited arbitrary values without tanking performance.",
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
        href: "https://youtu.be/qx_t3uae1o4",
        media: { kind: "video", host: "youtube", image: "qx_t3uae1o4" },
      },
    ],
  },
  {
    id: "whats-new-tailwind-v4",
    title: "What’s New in Tailwind CSS v4?",
    venue: "Commit Your Code ’24",
    href: "https://www.youtube.com/live/Ils_dA_fHmY?t=15711",
    summary:
      "Tailwind CSS v4 brings numerous enhancements to the developer experience. In this session, we’ll explore the key changes and new features to help you prepare for the official release of v4.",
    media: { kind: "video", host: "youtube", image: "Ils_dA_fHmY" },
    year: 2024,
  },
  {
    id: "second-brain",
    title: "The Power of a Second Brain in a Developer’s Workflow",
    venue: "C3 Conf",
    homeVenue: "C3 Dev Fest",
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
    id: "choosing-blog-topics",
    title: "Choosing Blog Topics and Boosting Content with SEO",
    venue: "THAT Conference",
    href: "https://www.youtube.com/watch?v=VS01DHSnGV0&t",
    summary:
      "Learn the art of selecting high-traffic article topics and mastering effective writing and formatting techniques to maximize engagement and readership.",
    media: { kind: "video", host: "youtube", image: "VS01DHSnGV0" },
    year: 2024,
  },
  {
    id: "native-class-nesting",
    title: "The Nest Big Thing in CSS: An Introduction to Native Class Nesting",
    venue: "Dallas Software Developer Meetup",
    href: "https://www.youtube.com/watch?v=4lNEn9bY-GE",
    summary:
      "Let’s explore native class nesting in CSS! We’ll cover the fundamentals of nesting, its benefits, and browser support.",
    media: { kind: "video", host: "youtube", image: "4lNEn9bY-GE" },
    year: 2023,
  },
  {
    id: "angular-signals",
    title: "Reactivity Without the Headache - An Introduction to Angular Signals",
    venue: "Lunch & Learn",
    href: null,
    summary:
      "Learn how Angular Signals introduce a new reactive way to track state across your application. We’ll refactor real code to use this new reactive pattern to simplify and minimize the codebase.",
    media: null,
    year: null,
  },
  {
    id: "testing-react",
    title: "Application Confidence - An Introduction to Testing React",
    venue: "Dallas Software Developer Meetup",
    href: null,
    summary:
      "An introducing to testing React Applications with the React Testing Library!",
    media: null,
    year: null,
  },
  {
    id: "live-link-previews",
    title: "Live Link Previews with Next.js",
    venue: "Dallas Software Developer Meetup",
    href: null,
    summary:
      "Learn how to display a preview of an externally linked site in your Next.js application!",
    media: null,
    year: null,
  },
  {
    id: "fullstack-chat",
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
    id: "how-ai-changed-my-workflow",
    title: "How AI Changed My Workflow as a Frontend Engineer",
    venue: "TuxCare Livestream",
    homeVenue: "TuxCare Stream",
    href: "https://www.youtube.com/watch?v=saFS_yVZ5o8",
    summary: "How AI Changed My Workflow as a Frontend Engineer",
    media: { kind: "video", host: "youtube", image: "saFS_yVZ5o8" },
    year: 2026,
  },
  {
    id: "devious-video-player",
    title: "Build a Devious Web Video Player in 4 Hours",
    venue: "Web Dev Challenge",
    homeVenue: "CodeTV",
    href: "https://youtu.be/bF32laUxoK0",
    summary: "Build a Devious Web Video Player in 4 Hours",
    media: { kind: "video", host: "youtube", image: "bF32laUxoK0" },
    year: 2025,
  },
  {
    id: "homeless-to-software-developer",
    title:
      "Homeless to Software Developer! TailwindCSS Usage and Best Practices!",
    venue: "Commit Your Code: Ep9",
    href: "https://youtu.be/eQsedvVk9sE",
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

const homeTalkIds = [
  "behind-the-scenes",
  "how-ai-changed-my-workflow",
  "second-brain",
  "devious-video-player",
] as const;

export const homeTalks: readonly Talk[] = homeTalkIds.map((id) => {
  const talk = talks.find((entry) => entry.id === id);
  if (!talk) throw new Error(`missing homepage talk ${id}`);
  return talk;
});
