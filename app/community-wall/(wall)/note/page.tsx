import { CommunityWallModal } from "@/app/components/CommunityWallModal";

type SearchParamProps = {
  searchParams: Promise<{ show?: string | string[] }>;
};

// Serves /community-wall?show=true through a rewrite in next.config.mjs. It
// reads the visitor's session, so it is rendered on every request.
export default async function Page({ searchParams }: SearchParamProps) {
  const show = (await searchParams).show === "true";

  return show ? <CommunityWallModal /> : null;
}
