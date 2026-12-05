import { HomeDashboard } from "@/components/home/home-dashboard";

export const metadata = { title: "Home" };

/** The signed-in home page (WS-173). The shell has already required an account. */
export default function HomePage() {
  return <HomeDashboard />;
}
