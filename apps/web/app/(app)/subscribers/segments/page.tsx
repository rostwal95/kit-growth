import PageHeader from "@/components/shell/PageHeader";
import TagListPanel from "@/components/segments/TagListPanel";
import SegmentListPanel from "@/components/segments/SegmentListPanel";

export default function SegmentsPage() {
  return (
    <div className="flex h-[calc(100vh-120px)] flex-col gap-6">
      <PageHeader
        title="Tags & Segments"
        subtitle="Organize your subscribers with tags and dynamic segments."
      />
      
      <div className="grid h-full gap-6 lg:grid-cols-2">
        <TagListPanel />
        <SegmentListPanel />
      </div>
    </div>
  );
}
