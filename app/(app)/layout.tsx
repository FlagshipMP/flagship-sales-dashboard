import { AppShell } from "@/components/layout/app-shell";
import { ReadOnly } from "@/components/writes/read-only";
import { getCurrentMember } from "@/lib/auth";
import { getSettings } from "@/lib/data/dashboard";

// Every signed-in page shares this: the navigation bar stays in place while
// the page on the right changes or loads.
export default async function SignedInLayout({ children }: LayoutProps<"/">) {
  const [member, settings] = await Promise.all([getCurrentMember(), getSettings()]);
  return (
    <ReadOnly value={member.role === "viewer"}>
      <AppShell member={member} usingSampleData={settings.usingSampleData} today={settings.today}>
        {children}
      </AppShell>
    </ReadOnly>
  );
}
