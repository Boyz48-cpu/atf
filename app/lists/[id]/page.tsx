import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import ListDetail from "@/components/list-detail";

export const dynamic = "force-dynamic";

export default async function ListPage({ params }: PageProps<"/lists/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <ListDetail listId={id} />;
}
