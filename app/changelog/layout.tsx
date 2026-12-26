import { MonospaceFont } from "@/app/components/MonospaceFont";

export default function ChangelogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <MonospaceFont />
      {children}
    </>
  );
}
