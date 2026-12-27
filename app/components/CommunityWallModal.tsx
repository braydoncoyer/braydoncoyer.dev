import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { COMMUNITY_WALL_TAG } from "../lib/communityWall/messages";
import { patterns } from "../lib/communityWall/types";
import createSupabaseServerClient from "../lib/supabase/server";
import { withTimeout } from "../lib/with-timeout";
import { CreateCommunityNoteBuilder } from "./CreateCommunityNoteBuilder";
import { SignInWithGitHub } from "./SignInWithGitHub";

const AUTH_TIMEOUT_MS = 3000;
// Longer, because a note that is saved after all would be posted twice when the
// visitor tries again.
const INSERT_TIMEOUT_MS = 10_000;

// Move the server action outside the component and mark it with 'use server'
async function handleCreateCommunityNote(formData: FormData) {
  "use server";

  const message = formData.get("message") as string;
  const patternIndex = parseInt(formData.get("patternIndex") as string);
  const rotation = parseInt(formData.get("rotation") as string);

  const supabase = await createSupabaseServerClient();
  const result = await withTimeout(supabase.auth.getUser(), AUTH_TIMEOUT_MS);
  const user = result?.data.user;

  if (!user) return;

  const newNote = {
    message,
    patternindex: patternIndex,
    rotation: rotation,
    user_id: user.id,
    creator_name: user.user_metadata.full_name,
    creator_avatar_url: user.user_metadata.avatar_url,
  };

  const { error } = await supabase
    .from("messages")
    .insert(newNote)
    .select()
    .abortSignal(AbortSignal.timeout(INSERT_TIMEOUT_MS));

  if (!error) {
    // Drop the cached messages first, so the redirect shows the new note.
    revalidateTag(COMMUNITY_WALL_TAG);
    redirect("/community-wall");
  }
}

export async function CommunityWallModal() {
  const supabase = await createSupabaseServerClient();
  const result = await withTimeout(supabase.auth.getUser(), AUTH_TIMEOUT_MS);
  const user = result?.data.user;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70">
      <div className="flex min-h-screen items-center justify-center">
        {!user ? (
          <SignInWithGitHub />
        ) : (
          <CreateCommunityNoteBuilder
            onSubmit={handleCreateCommunityNote}
            // Picked here, so the server and the browser draw the same one.
            initialPatternIndex={Math.floor(Math.random() * patterns.length)}
            creator_name={user.user_metadata.full_name}
            creator_avatar_url={user.user_metadata.avatar_url}
          />
        )}
      </div>
    </div>
  );
}
