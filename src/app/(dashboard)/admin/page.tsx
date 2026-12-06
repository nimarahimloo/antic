import { serverAuthFetch } from "@/lib/server-auth-fetch";
import AdminDashboardClient, {
  type DashboardStats,
} from "./AdminDashboardClient";

export const dynamic = "force-dynamic";
export const runtime = 'edge';

export default async function AdminDashboardPage() {
  let initialStats: DashboardStats | null = null;
  try {
    initialStats = await serverAuthFetch<DashboardStats>("/diagnostic/overview");
  } catch {
    initialStats = null;
  }

  return <AdminDashboardClient initialStats={initialStats} />;
}
