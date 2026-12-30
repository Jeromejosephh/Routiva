import Link from "next/link";
import Logo from "@/components/Logo";

//a logo, a title and one thing to do: sign-in, sign-out and error pages
export default function CenteredPage({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="flex-1 w-full max-w-sm mx-auto px-5 py-12 flex flex-col justify-center">
      <Link href="/" className="self-start">
        <Logo className="h-8" />
      </Link>
      <h1 className="mt-10 text-3xl font-bold tracking-tight">{title}</h1>
      {text && <p className="mt-2 text-muted text-pretty">{text}</p>}
      {children && <div className="mt-8">{children}</div>}
    </main>
  );
}
