import { MonospaceFont } from "@/app/components/MonospaceFont";

export default function BlogLayout({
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
