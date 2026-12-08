import Image from "next/image";
import Link from "next/link";
import { LangSwitch } from "@/components/LangSwitch";

/** Simple centered layout for login / signup screens. */
export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-10 pt-4">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="Home">
          <Image src="/icons/icon-192.png" alt="" width={40} height={40} className="rounded-xl" />
        </Link>
        <LangSwitch />
      </header>
      <h1 className="mb-6 mt-8 text-2xl font-bold">{title}</h1>
      {children}
    </main>
  );
}
