export type WritingPreviewImage = {
  src: string;
  srcset: string;
};

export type WritingPreview = {
  href: string;
  title: string;
  summary: string;
  image: WritingPreviewImage | null;
};
