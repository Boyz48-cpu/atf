import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { providerEnabled } from "@/lib/oauth";
import AuthForm from "@/components/auth-form";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");
  return (
    <AuthForm
      mode="signup"
      providers={{
        github: providerEnabled("github"),
        google: providerEnabled("google"),
      }}
    />
  );
}
