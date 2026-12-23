import { redirect } from "next/navigation";
import { DEFAULT_STORE, MARKETING_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

export default function Home() {
  redirect(DEFAULT_STORE ? `/store/${encodeURIComponent(DEFAULT_STORE)}` : MARKETING_URL);
}
