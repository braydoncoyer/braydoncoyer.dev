import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import type { Talk, TalkMedia } from "../data/talks";

export type HostIcon = "youtube" | "play" | "mic";

export type HostRecord = {
  name: string;
  action: "Watch" | "Listen";
  icon: HostIcon;
};

export const hosts: Record<string, HostRecord> = {
  youtube: { name: "YouTube", action: "Watch", icon: "youtube" },
  gitnation: { name: "GitNation", action: "Watch", icon: "play" },
  x: { name: "X", action: "Listen", icon: "mic" },
};

export type TalkPreviewImage = {
  src: string;
  srcset: string;
};

export type TalkPreviewAppearance = {
  venue: string;
  href: string;
  media: TalkMedia | null;
  image: TalkPreviewImage | null;
  pill: { label: string; icon: HostIcon } | null;
  cta: "Watch →" | "Listen →" | null;
};

export type TalkPreview = {
  id?: string;
  title: string;
  venue: string;
  homeVenue?: string;
  href: string | null;
  summary: string;
  media: TalkMedia | null;
  image: TalkPreviewImage | null;
  pill: { label: string; icon: HostIcon } | null;
  cta: "Watch →" | "Listen →" | null;
  appearances: readonly TalkPreviewAppearance[] | null;
  year?: number | null;
};

const talkImages = import.meta.glob<{ default: ImageMetadata }>(
  "../assets/talks/*.{jpg,jpeg,png,webp}",
  { eager: true },
);

export function hostRecord(host: string, kind: TalkMedia["kind"]): HostRecord {
  const known = hosts[host];
  if (known) return known;
  const name = host.slice(0, 1).toUpperCase() + host.slice(1);
  return {
    name,
    action: kind === "audio" ? "Listen" : "Watch",
    icon: kind === "audio" ? "mic" : "play",
  };
}

export function hostPill(media: TalkMedia) {
  const record = hostRecord(media.host, media.kind);
  return {
    label: `${record.action} on ${record.name}`,
    icon: record.icon,
    cta: `${record.action} →` as const,
  };
}

function assetFor(key: string) {
  const match = Object.entries(talkImages).find(([path]) =>
    path.includes(`/talks/${key}.`),
  );
  return match?.[1].default ?? null;
}

async function resolveMedia(
  href: string | null,
  media: TalkMedia | null,
): Promise<{
  media: TalkMedia | null;
  image: TalkPreviewImage | null;
  pill: { label: string; icon: HostIcon } | null;
  cta: "Watch →" | "Listen →" | null;
}> {
  if (!media || !href) {
    return { media: null, image: null, pill: null, cta: null };
  }
  const pill = hostPill(media);
  if (media.kind === "audio") {
    return {
      media,
      image: null,
      pill: { label: pill.label, icon: pill.icon },
      cta: pill.cta,
    };
  }
  const asset = assetFor(media.image);
  if (!asset) {
    return { media: null, image: null, pill: null, cta: null };
  }
  const [w480, w720] = await Promise.all([
    getImage({ src: asset, width: 480, format: "webp" }),
    getImage({ src: asset, width: 720, format: "webp" }),
  ]);
  return {
    media,
    image: {
      src: w720.src,
      srcset: `${w480.src} 480w, ${w720.src} 720w`,
    },
    pill: { label: pill.label, icon: pill.icon },
    cta: pill.cta,
  };
}

export async function resolveTalkPreview(talk: Talk): Promise<TalkPreview> {
  const resolved = await resolveMedia(talk.href, talk.media);
  const appearances = talk.appearances
    ? await Promise.all(
        talk.appearances.map(async (appearance) => {
          const next = await resolveMedia(appearance.href, appearance.media);
          return {
            venue: appearance.venue,
            href: appearance.href,
            media: next.media,
            image: next.image,
            pill: next.pill,
            cta: next.cta,
          };
        }),
      )
    : null;
  return {
    ...talk,
    media: resolved.media,
    image: resolved.image,
    pill: resolved.pill,
    cta: resolved.cta,
    appearances,
  };
}

export function talkHasPreview(talk: {
  href: string | null;
  pill: TalkPreview["pill"];
  image: TalkPreviewImage | null;
  media: TalkMedia | null;
}) {
  return Boolean(talk.href && talk.pill && (talk.image || talk.media?.kind === "audio"));
}
