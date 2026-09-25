import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { getNoticeSettingsAction } from "@/app/actions/notices";
import { NoticeSettings } from "@/components/notice-settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "提示",
  robots: { index: false, follow: false },
};

export default async function NoticeSettingsPage() {
  const data = await getNoticeSettingsAction();
  if (!data.ok && data.unauthorized) {
    redirect(`/login?next=${encodeURIComponent("/settings/notices")}`);
  }
  if (!data.ok) {
    return (
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6">
        <Alert variant="error" layout="inline" className="p-4">
          <AlertDescription>{data.error}</AlertDescription>
        </Alert>
      </main>
    );
  }
  return <NoticeSettings data={data} />;
}
