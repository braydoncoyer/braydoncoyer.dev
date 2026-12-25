import {
  extractUniqueBlogCategories,
  fetchAndSortBlogPosts,
} from "app/lib/utils";
import { NewsletterSignUp } from "@/app/components/NewsletterSignUp";
import { BlogPostList } from "@/app/components/BlogPostList";
import { CategorySelect } from "@/app/components/CategorySelect";
import { GridWrapper } from "@/app/components/GridWrapper";
import { pageMetadata } from "@/app/lib/seo";

// Every category is built ahead of time and refreshed every minute for the read
// counts. Other spellings (/blog/category/Angular) and unknown categories are
// built on their first visit.
export const revalidate = 60;

export function generateStaticParams() {
  return Array.from(extractUniqueBlogCategories(fetchAndSortBlogPosts())).map(
    (category) => ({ category: category.toLowerCase() }),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const category = decodeURIComponent((await params).category).toLowerCase();
  return pageMetadata({
    title: `Articles about ${category}`,
    description: `Everything I've written about ${category}: tutorials, tips and lessons learned.`,
    path: `/blog/category/${encodeURIComponent(category)}`,
  });
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const allPublishedBlogPosts = fetchAndSortBlogPosts();
  const categories = Array.from(
    extractUniqueBlogCategories(allPublishedBlogPosts),
  );

  const category = decodeURIComponent((await params).category).toLowerCase();

  const categoryPosts = allPublishedBlogPosts.filter((post) => {
    return (
      Array.isArray(post.categories) &&
      post.categories.some(
        (cat) => typeof cat === "string" && cat.toLowerCase() === category,
      )
    );
  });

  return (
    <div className="mt-14 space-y-16 md:mt-16">
      <GridWrapper>
        <h1 className="mx-auto max-w-2xl text-center text-4xl font-medium leading-tight tracking-tighter text-text-primary md:text-6xl md:leading-[64px]">
          {`Articles about ${category}`}
        </h1>
      </GridWrapper>

      <div>
        <CategorySelect categories={categories} currentCategory={category} />
        <BlogPostList posts={categoryPosts} />
      </div>

      <NewsletterSignUp
        title={`Stay updated on ${category} articles`}
        description={`Sign up to receive notifications about new blog posts, insights, and exclusive content directly in your inbox.`}
        buttonText="Get Notified"
      />
    </div>
  );
}
