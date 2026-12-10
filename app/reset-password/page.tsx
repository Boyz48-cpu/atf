import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import ResetForm from "@/components/reset-form";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect("/");
  return <ResetForm token={typeof token === "string" ? token : ""} />;
}
