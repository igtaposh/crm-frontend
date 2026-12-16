import { session } from "@/api/session";
import { redirect } from "next/navigation";
import Workspace from "@/components/Workspace";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await session();
  if (!auth) redirect("/login");
  return <Workspace auth={auth}>{children}</Workspace>;
}
