import React from "react";
import { cn } from "@/lib/utils";
import { getConfidenceLevel } from "@/lib/detection-types";

interface ConfidenceBadgeProps {
  confidence: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

export function ConfidenceBadge({
  confidence,
  size = "md",
  showLabel = false,
  className,
}: ConfidenceBadgeProps) {
  const level = getConfidenceLevel(confidence);
  const percentage = Math.round(confidence * 100);

  const sizeClasses = {
    sm: "text-xs px-1.5 py-0.5",
    md: "text-sm px-2 py-1",
    lg: "text-base px-3 py-1.5",
  };

  const levelClasses = {
    high: "bg-success/20 text-success border-success/30",
    medium: "bg-warning/20 text-warning border-warning/30",
    low: "bg-destructive/20 text-destructive border-destructive/30",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium rounded-full border",
        sizeClasses[size],
        levelClasses[level],
        className
      )}
    >
      {showLabel && <span className="capitalize">{level}</span>}
      <span>{percentage}%</span>
    </span>
  );
}

interface ConfidenceBarProps {
  confidence: number;
  className?: string;
  showValue?: boolean;
}

export function ConfidenceBar({
  confidence,
  className,
  showValue = true,
}: ConfidenceBarProps) {
  const level = getConfidenceLevel(confidence);
  const percentage = Math.round(confidence * 100);

  const levelClasses = {
    high: "bg-success",
    medium: "bg-warning",
    low: "bg-destructive",
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", levelClasses[level])}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {showValue && (
        <span className="text-sm font-medium text-muted-foreground w-12 text-right">
          {percentage}%
        </span>
      )}
    </div>
  );
}
