import { _generateMetadata } from "app/_utils";
import { getServerSession } from "@calcom/features/auth/lib/getServerSession";
import { buildLegacyRequest } from "@lib/buildLegacyCtx";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import SdrSetupWizard from "./wizard";

export const generateMetadata = async () =>
  await _generateMetadata(
    () => "Set up your SDR team — Closedate",
    () => "Create a round-robin Discovery Call link for your sales team in under 2 minutes.",
    true
  );

export default async function SdrSetupPage() {
  const session = await getServerSession({ req: buildLegacyRequest(await headers(), await cookies()) });
  if (!session?.user?.id) {
    return redirect("/auth/login?callbackUrl=/sdr-setup");
  }
  return <SdrSetupWizard />;
}
