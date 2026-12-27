import { redirect } from "next/navigation";

/** The Proxy sends `/` to `/login` or `/dashboard`; this is a static fallback. */
export default function HomePage() {
  redirect("/dashboard");
}
