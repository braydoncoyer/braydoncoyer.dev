import Link from "next/link";
import { getCommunityWallMessages } from "@/app/lib/communityWall/messages";
import { InfiniteCanvas } from "@/app/components/InfiniteCanvas";
import { CommunityWallCard } from "@/app/components/CommunityWallCard";
import { GridWrapper } from "@/app/components/GridWrapper";
import { Button } from "@/app/components/Button";
import { pageMetadata } from "@/app/lib/seo";

export const metadata = pageMetadata({
  title: "Community Wall",
  description:
    "Leave a note on my community wall and read what others have shared.",
  path: "/community-wall",
});

function MessagesUnavailable() {
  return (
    <p className="text-center text-text-secondary">
      The messages can&apos;t be loaded right now. Please try again in a moment.
    </p>
  );
}

// The wall itself, shared by the static page and the "Leave a note" page. Keep
// cookies, headers and other per-visitor data out of here, or the static page
// becomes dynamic. The (wall) folder keeps template.tsx, which scrolls to the
// top, from running again when the note window opens or closes.
export default async function CommunityWallLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const messages = await getCommunityWallMessages();

  return (
    <>
      {children}

      {/* Page Header */}
      <div className="mt-14 pb-8 md:mt-16">
        <GridWrapper>
          <div className="space-y-6">
            <div className="space-y-3">
              <h1 className="mx-auto max-w-2xl text-center text-4xl font-medium leading-tight tracking-tighter text-text-primary md:text-6xl md:leading-[64px]">
                Community Wall
              </h1>
              <p className="mx-auto max-w-2xl text-center text-lg text-text-secondary">
                Leave a message, share your thoughts, or just say hello.
              </p>
              <p className="mx-auto hidden max-w-2xl text-center text-lg text-text-secondary md:block">
                Click and drag to explore all the messages scattered across the
                canvas.
              </p>
            </div>
            {/* Desktop Add Button */}
            <div className="hidden pb-2 text-center md:block">
              <Button
                variant="primary"
                href="/community-wall?show=true"
                prefetch={true}
              >
                Leave a note
              </Button>
            </div>
          </div>
        </GridWrapper>
      </div>

      {/* Mobile: Original Grid Layout with sticky button */}
      <div className="block min-h-screen md:hidden">
        {/* Messages Grid with extra bottom padding */}
        <div className="flex flex-wrap justify-center gap-12 p-6 pb-40">
          {messages === null && <MessagesUnavailable />}
          {messages?.map((message) => (
            <CommunityWallCard
              key={message.id}
              message={message.message}
              patternIndex={message.patternindex}
              author={message.creator_name}
              profilePicture={message.creator_avatar_url}
              rotation={message.rotation}
              className="h-[300px] w-[250px] shadow-[12px_12px_0px_0px_rgba(214,218,222,0.3)]"
            />
          ))}
        </div>

        {/* Sticky button container */}
        <div className="pointer-events-none sticky bottom-0 -mt-40 mb-8 flex h-32 items-end justify-center bg-gradient-to-b from-transparent to-zinc-300 pb-8">
          <Link href="/community-wall?show=true" prefetch={true}>
            <button
              className="group pointer-events-auto flex h-[60px] w-[60px] items-center justify-center rounded-full bg-dark-primary shadow-lg transition-transform hover:scale-110"
              aria-label="Add new item"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                className="text-gray-400 group-hover:text-gray-200"
              >
                <path
                  d="M12 4V20M4 12H20"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </Link>
        </div>
      </div>

      {/* Desktop: Infinite Canvas */}
      <GridWrapper className="hidden md:block">
        {messages ? (
          <InfiniteCanvas messages={messages} />
        ) : (
          <div className="flex h-[600px] items-center justify-center">
            <MessagesUnavailable />
          </div>
        )}
      </GridWrapper>
    </>
  );
}
