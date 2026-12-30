import Image from "next/image";

export default function Logo({ className = "h-7" }: { className?: string }) {
  return (
    <Image src="/logo-2.png" alt="Routiva" width={319} height={96} priority className={`w-auto ${className}`} />
  );
}
