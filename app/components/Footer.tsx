import Link from "next/link";
import { SocialPill } from "./SocialPill";
import { GridWrapper } from "./GridWrapper";
import { CurrentYear } from "./CurrentYear";

interface FooterLink {
  href: string;
  label: string;
  isExternal?: boolean;
  prefetch?: false;
}

interface FooterSection {
  title: string;
  links: FooterLink[];
}

const footerSections: FooterSection[] = [
  {
    title: "General",
    links: [
      { href: "/", label: "Home" },
      { href: "/about", label: "About" },
      { href: "/projects", label: "Projects" },
      { href: "/blog", label: "Blog" },
    ],
  },
  {
    title: "Specifics",
    links: [
      { href: "/toolbox", label: "Toolbox" },
      { href: "/speaking", label: "Speaking" },
      {
        href: "https://braydoncoyer.lemonsqueezy.com/",
        label: "Products",
        isExternal: true,
      },
      // A prefetch would download every note, on every page of the site
      { href: "/community-wall", label: "Community Wall", prefetch: false },
    ],
  },
  {
    title: "Extra",
    links: [
      { href: "/changelog", label: "Changelog" },
      { href: "/connections", label: "Connections" },
      { href: "/links", label: "Links" },
      { href: "/stats", label: "Stats" },
      { href: "/rss.xml", label: "RSS" },
    ],
  },
];

export function Footer(): JSX.Element {
  const renderFooterLink = (link: FooterLink): JSX.Element => {
    if (link.isExternal) {
      return (
        <a href={link.href} target="_blank" rel="noopener noreferrer">
          {link.label}
        </a>
      );
    }
    return (
      <Link href={link.href} prefetch={link.prefetch}>
        {link.label}
      </Link>
    );
  };

  return (
    <>
      <div className="relative max-w-7xl border-border-primary/50">
        <GridWrapper>
          <div className="max-w-6xl divide-y px-4 lg:mx-auto lg:flex lg:divide-x lg:px-4 xl:px-0">
            <div className="flex w-full py-6 text-sm">
              <div>
                <div className="flex-grow space-y-6">
                  <Link className="inline-block" href="/">
                    <img
                      className="h-10 w-10"
                      src="/bcoyerlogo_dark.svg"
                      alt="Braydon's Logo"
                    />
                  </Link>
                  <p className="w-60 leading-5 text-gray-500">
                    I&apos;m Braydon - a senior front-end developer, blogger and
                    public speaker. Thanks for checking out my site!
                  </p>
                </div>
                <p className="mt-6 text-gray-500">
                  © <CurrentYear initialYear={new Date().getFullYear()} />{" "}
                  Braydon Coyer
                </p>
              </div>
              <div className="flex w-full items-end justify-end pr-16">
                <SocialPill />
              </div>
            </div>
            <div className="flex w-full flex-col items-end py-6 text-xs lg:pl-16">
              <div className="ld:space-x-0 flex w-full justify-between md:justify-start md:space-x-36 lg:justify-between">
                {footerSections.map((section) => (
                  <div key={section.title}>
                    <span className="mb-4 inline-block text-base font-medium text-text-primary">
                      {section.title}
                    </span>
                    <ul className="space-y-2 text-sm text-gray-500">
                      {section.links.map((link) => (
                        <li className="hover:text-text-primary" key={link.href}>
                          {renderFooterLink(link)}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </GridWrapper>
      </div>
      <div className="relative h-8 w-full [background-image:linear-gradient(45deg,theme(colors.border-primary)_12.50%,transparent_12.50%,transparent_50%,theme(colors.border-primary)_50%,theme(colors.border-primary)_62.50%,transparent_62.50%,transparent_100%)] [background-size:5px_5px]"></div>
    </>
  );
}
