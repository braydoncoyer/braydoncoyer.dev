export type WritingPreviewImage = {
  src: string;
  srcset: string;
};

export type WritingPreview = {
  href: string;
  title: string;
  summary: string;
  publishedAt: string;
  dateLabel: string;
  image: WritingPreviewImage | null;
};

const writingDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatWritingDate(date: Date): string {
  return writingDate.format(date);
}
