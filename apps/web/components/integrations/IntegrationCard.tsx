"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";

type IntegrationCardProps = {
  name: string;
  description: string;
  icon: React.ReactNode;
  connected?: boolean;
  onConnect?: () => void;
};

export default function IntegrationCard({
  name,
  description,
  icon,
  connected,
  onConnect,
}: IntegrationCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-muted">
            {icon}
          </div>
          <CardTitle className="text-base">{name}</CardTitle>
        </div>
        {connected && (
          <Badge
            variant="secondary"
            className="border border-success-border bg-success-soft text-success hover:bg-success-soft"
          >
            <Check className="mr-1 h-3 w-3" />
            Connected
          </Badge>
        )}
      </CardHeader>
      <CardContent className="flex-1 pt-4">
        <CardDescription>{description}</CardDescription>
      </CardContent>
      <CardFooter>
        <Button
          variant={connected ? "outline" : "default"}
          className="w-full transition-none"
          onClick={onConnect}
          aria-label={`${connected ? "Disconnect" : "Connect"} ${name}`}
        >
          {connected ? "Disconnect" : "Connect"}
        </Button>
      </CardFooter>
    </Card>
  );
}
