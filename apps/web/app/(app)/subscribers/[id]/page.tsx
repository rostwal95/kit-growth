"use client";

import { use, useEffect, useMemo, useState } from "react";
import ProfileHeader from "@/components/subscribers/profile/ProfileHeader";
import ProfileCard from "@/components/subscribers/profile/ProfileCard";
import CustomFieldsPanel from "@/components/subscribers/profile/CustomFieldsPanel";
import TagChips from "@/components/subscribers/profile/TagChips";
import SegmentChips from "@/components/subscribers/profile/SegmentChips";
import EmailHistoryTable from "@/components/subscribers/profile/EmailHistoryTable";
import AutomationParticipation from "@/components/subscribers/profile/AutomationParticipation";
import PurchaseHistory from "@/components/subscribers/profile/PurchaseHistory";
import SubscribersError from "@/components/states/SubscribersError";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  Subscriber,
  SubscriberEmailHistoryItem,
  SubscriberPurchase,
  SubscriberSegment,
  SubscriberTag,
} from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

type SubscriberProfilePageProps = {
  params: Promise<{ id: string }>;
};

type SubscriberProfileData = {
  subscriber: Subscriber;
  tags: SubscriberTag[];
  segments: SubscriberSegment[];
  emailHistory: SubscriberEmailHistoryItem[];
  purchases: SubscriberPurchase[];
};

export default function SubscriberProfilePage({
  params,
}: SubscriberProfilePageProps) {
  const { id } = use(params);
  const repository = useMemo(() => createBrowserAppServices().subscribers, []);
  const [profile, setProfile] = useState<SubscriberProfileData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([
      repository.get(id),
      repository.getTags(id),
      repository.getSegments(id),
      repository.getEmailHistory(id),
      repository.getPurchases(id),
    ])
      .then(([subscriber, tags, segments, emailHistory, purchases]) => {
        if (!active) return;
        setProfile({ subscriber, tags, segments, emailHistory, purchases });
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [id, repository]);

  if (failed) return <SubscribersError />;

  if (!profile) {
    return (
      <div
        className="space-y-6"
        role="status"
        aria-label="Loading subscriber profile"
      >
        <Skeleton className="h-28 rounded-[10px]" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-[10px] lg:col-span-2" />
          <Skeleton className="h-80 rounded-[10px]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <ProfileHeader subscriber={profile.subscriber} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <EmailHistoryTable emails={profile.emailHistory} />
          <AutomationParticipation automations={[]} />
        </div>
        <div className="space-y-6">
          <ProfileCard subscriber={profile.subscriber} />
          <CustomFieldsPanel fields={profile.subscriber.custom_fields} />
          <TagChips tags={profile.tags} />
          <SegmentChips segments={profile.segments} />
          <PurchaseHistory purchases={profile.purchases} />
        </div>
      </div>
    </div>
  );
}
