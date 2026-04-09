import React from "react";
import { cn } from "@/lib/utils";
import { Wifi, WifiOff, Cpu, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { HealthStatus } from "@/lib/detection-types";

interface ConnectionStatusProps {
  status: HealthStatus | null;
  isLoading?: boolean;
  className?: string;
}

export function ConnectionStatus({
  status,
  isLoading,
  className,
}: ConnectionStatusProps) {
  if (isLoading) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
        <span className="text-sm text-muted-foreground">Connecting...</span>
      </div>
    );
  }

  if (!status || status.status === "offline") {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <WifiOff className="w-4 h-4 text-destructive" />
        <span className="text-sm text-muted-foreground">Backend Offline</span>
        <Badge variant="outline" className="text-xs border-destructive text-destructive">
          Demo Mode
        </Badge>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="flex items-center gap-2">
        <Wifi className="w-4 h-4 text-success" />
        <span className="text-sm text-muted-foreground">Connected</span>
      </div>
      
      {status.gpuAvailable && (
        <div className="flex items-center gap-1">
          <Cpu className="w-4 h-4 text-primary" />
          <span className="text-xs text-muted-foreground">{status.gpuName}</span>
        </div>
      )}

      {status.modelLoaded && (
        <Badge variant="secondary" className="text-xs">
          {status.modelVersion || "YOLOv8"}
        </Badge>
      )}
    </div>
  );
}
