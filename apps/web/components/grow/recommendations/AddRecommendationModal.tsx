import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

type AddRecommendationModalProps = {
  onCreated?: () => void;
};

export default function AddRecommendationModal({
  onCreated,
}: AddRecommendationModalProps) {
  const repository = useMemo(
    () => createBrowserAppServices().recommendations,
    [],
  );
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Creator name is required");
      return;
    }
    setIsSaving(true);
    try {
      await repository.create({
        name: name.trim(),
        url: url.trim() || undefined,
      });
      toast.success("Recommendation added");
      setName("");
      setUrl("");
      onCreated?.();
    } catch {
      toast.error("Failed to add recommendation");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add recommendation
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Add recommendation</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-text">
              Creator name
            </label>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Creator or newsletter name"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-text">Creator URL</label>
            <Input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://creator.example.com"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              setName("");
              setUrl("");
            }}
          >
            Clear
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save recommendation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
