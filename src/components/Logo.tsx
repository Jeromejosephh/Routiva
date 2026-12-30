import Image from "next/image";

export default function Logo({ className = "h-7" }: { className?: string }) {
  return (
    <Image src="/logo.png" alt="Routiva" width={305} height={96} priority className={`w-auto ${className}`} />
  );
}
