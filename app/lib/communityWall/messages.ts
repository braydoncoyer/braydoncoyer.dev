import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";

export const COMMUNITY_WALL_TAG = "community-wall";

const TIMEOUT_MS = 3000;

export type CommunityWallMessage = {
  id: string;
  message: string;
  patternindex: number;
  rotation: number;
  creator_name: string;
  creator_avatar_url: string;
};

// Throws on failure so that unstable_cache never stores a bad result.
async function fetchMessages(): Promise<CommunityWallMessage[]> {
  // The result is shared between visitors, so read it as a signed-out visitor:
  // the public key and no session cookies.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data, error } = await supabase
    .from("messages")
    .select(
      "id, message, patternindex, rotation, creator_name, creator_avatar_url",
    )
    .order("created_at", { ascending: false })
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));

  if (error) throw new Error(`Failed to load messages: ${error.message}`);

  return data;
}

// Shared between requests for up to a minute, or until a new note revalidates
// the tag. The minute is part of the key for the reason in view-counts.ts: an
// old entry is never served, and no refresh has to outlive its response.
const getCachedMessages = unstable_cache(
  (_minute: number) => fetchMessages(),
  ["community-wall-messages"],
  { revalidate: 60, tags: [COMMUNITY_WALL_TAG] },
);

// A copy of the last good messages for when the database fails. It has no tag, so
// it survives a new note dropping the entry above. Pass messages to refresh it;
// without them it only reads what is there, and throws when nothing is. The page
// can't be cached for longer than `revalidate`, so a failure is retried sooner.
function lastGoodMessages(messages?: CommunityWallMessage[]) {
  return unstable_cache(
    async () => {
      if (!messages) throw new Error("No earlier messages to show");
      return messages;
    },
    ["community-wall-last-good"],
    { revalidate: messages ? 60 : 10 },
  )();
}

// Returns null when there are no messages to show at all, so the page can tell a
// failure from an empty wall.
export async function getCommunityWallMessages() {
  try {
    const messages = await getCachedMessages(Math.floor(Date.now() / 60_000));
    await lastGoodMessages(messages);
    return messages;
  } catch (error) {
    console.error(error);
    return lastGoodMessages().catch(() => null);
  }
}
