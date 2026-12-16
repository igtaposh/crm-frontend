import { session } from "@/api/session";
import { redirect } from "next/navigation";
export default async function Home() {
  redirect((await session()) ? "/dashboard" : "/login");
}
