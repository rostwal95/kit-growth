import { cookies } from "next/headers";
import { ApiClient } from "@/lib/api";

export const getServerApi = async () => {
  const cookieStore = await cookies();
  const workspaceId = cookieStore.get("kit.workspaceId")?.value ?? null;
  return new ApiClient({ workspaceId });
};
