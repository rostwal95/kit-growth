import { redirect } from "next/navigation";
import DemoLandingPage from "@/components/demo/DemoLandingPage";
import { isDemoRuntime } from "@/lib/runtime";

export default function Home() {
  if (isDemoRuntime()) return <DemoLandingPage />;
  redirect("/dashboard");
}
