import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { providerEnabled } from "@/lib/oauth";
import AuthForm from "@/components/auth-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");
  return (
    <AuthForm
      mode="login"
      providers={{
        github: providerEnabled("github"),
        google: providerEnabled("google"),
      }}
    />
  );
}
