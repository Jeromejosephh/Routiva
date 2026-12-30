import Link from "next/link";
import CenteredPage from "@/components/CenteredPage";
import { PRIMARY } from "@/components/styles";

export default function NotFound() {
  return (
    <CenteredPage title="This page doesn't exist">
      <Link href="/dashboard" className={`${PRIMARY} w-full`}>
        Go to Today
      </Link>
    </CenteredPage>
  );
}
