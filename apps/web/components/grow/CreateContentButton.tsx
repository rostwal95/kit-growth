import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CreateContentButton() {
  return (
    <Link href="/grow/new">
      <Button size="sm" variant="default" className="gap-2">
        <Plus className="h-4 w-4" /> Create new
      </Button>
    </Link>
  );
}
