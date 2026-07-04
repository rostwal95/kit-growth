import { redirect } from "next/navigation";
import DemoBootstrap from "@/components/demo/DemoBootstrap";
import { isDemoRuntime } from "@/lib/runtime";

export default function DemoPage() {
  if (!isDemoRuntime()) redirect("/signup");
  return <DemoBootstrap />;
}
