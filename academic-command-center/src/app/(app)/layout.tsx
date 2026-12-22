import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="flex flex-1 min-h-screen">
      <Sidebar email={user?.email ?? ""} />
      <div className="flex-1 flex flex-col min-w-0">{children}</div>
    </div>
  );
}
