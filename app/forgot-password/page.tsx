import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import ForgotForm from "@/components/forgot-form";

export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");
  return <ForgotForm />;
}
