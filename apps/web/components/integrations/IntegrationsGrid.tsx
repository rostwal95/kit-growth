"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import IntegrationCard from "@/components/integrations/IntegrationCard";
import ConnectIntegrationDialog from "@/components/integrations/ConnectIntegrationDialog";
import { Box, ShoppingCart, CreditCard, MessageSquare } from "lucide-react";
import type { Integration } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

const INTEGRATIONS = [
  {
    id: "shopify",
    name: "Shopify",
    description: "Sync customers and orders from your Shopify store.",
    icon: <ShoppingCart className="h-5 w-5" />,
  },
  {
    id: "stripe",
    name: "Stripe",
    description: "Accept payments and sync customer data.",
    icon: <CreditCard className="h-5 w-5" />,
  },
  {
    id: "zapier",
    name: "Zapier",
    description: "Connect with 5,000+ apps via Zapier.",
    icon: <Box className="h-5 w-5" />,
  },
  {
    id: "intercom",
    name: "Intercom",
    description: "Sync leads from Intercom chat.",
    icon: <MessageSquare className="h-5 w-5" />,
  },
];

export default function IntegrationsGrid() {
  const [selectedIntegration, setSelectedIntegration] = useState<
    (typeof INTEGRATIONS)[number] | null
  >(null);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const services = useMemo(() => createBrowserAppServices(), []);
  const repository = services.integrations;

  const loadIntegrations = useCallback(async () => {
    try {
      const data = await repository.list();
      setIntegrations(data);
    } catch {
      setIntegrations([]);
    }
  }, [repository]);

  useEffect(() => {
    let active = true;
    void repository
      .list()
      .then((data) => {
        if (active) setIntegrations(data);
      })
      .catch(() => {
        if (active) setIntegrations([]);
      });
    return () => {
      active = false;
    };
  }, [repository]);

  const connectedProviders = useMemo(() => {
    return new Set(
      integrations
        .filter((item) => item.status === "connected")
        .map((item) => item.provider),
    );
  }, [integrations]);

  const handleConnect = async (apiKey: string) => {
    if (!selectedIntegration) return;
    setIsConnecting(true);
    try {
      await repository.connect(selectedIntegration.id, {
        credentials: apiKey ? { api_key: apiKey } : undefined,
      });
      toast.success(`${selectedIntegration.name} connected`);
      await loadIntegrations();
      setSelectedIntegration(null);
    } catch {
      toast.error("Failed to connect integration");
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async (integration: Integration) => {
    try {
      await repository.delete(integration.id);
      setIntegrations((current) =>
        current.filter((item) => item.id !== integration.id),
      );
      toast.success(`${integration.provider} disconnected`);
    } catch {
      toast.error("Integration could not be disconnected");
    }
  };

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {INTEGRATIONS.map((integration) => {
          const connectedIntegration = integrations.find(
            (item) => item.provider === integration.id,
          );
          return (
            <IntegrationCard
              key={integration.id}
              name={integration.name}
              description={integration.description}
              icon={integration.icon}
              connected={connectedProviders.has(integration.id)}
              onConnect={() =>
                connectedIntegration
                  ? void handleDisconnect(connectedIntegration)
                  : setSelectedIntegration(integration)
              }
            />
          );
        })}
      </div>

      <ConnectIntegrationDialog
        open={!!selectedIntegration}
        onOpenChange={(open) => !open && setSelectedIntegration(null)}
        integrationName={selectedIntegration?.name || ""}
        onConnect={handleConnect}
        isConnecting={isConnecting}
        simulated={services.runtime === "demo"}
      />
    </>
  );
}
