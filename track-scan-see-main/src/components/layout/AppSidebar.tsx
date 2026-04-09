import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Image,
  Video,
  Car,
  Settings,
  History,
  Camera,
  ChevronLeft,
  ChevronRight,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ConnectionStatus } from "@/components/detection/ConnectionStatus";
import { useHealthCheck } from "@/hooks/use-detection-api";
import { useSettings } from "@/contexts/SettingsContext";
import { useEffect } from "react";

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

const navItems = [
  {
    title: "Dashboard",
    icon: LayoutDashboard,
    path: "/",
  },
  {
    title: "Image Detection",
    icon: Image,
    path: "/image",
  },
  {
    title: "Traffic Analysis",
    icon: Car,
    path: "/traffic",
  },

  {
    title: "Live Webcam",
    icon: Camera,
    path: "/webcam",
  },
];

export function AppSidebar({ isCollapsed, onToggle }: SidebarProps) {
  const location = useLocation();
  const { data: healthStatus, isLoading } = useHealthCheck();
  const { setIsConnected } = useSettings();

  // Update connection status when health check changes
  useEffect(() => {
    if (healthStatus) {
      setIsConnected(healthStatus.status === 'online' && healthStatus.modelLoaded);
    } else if (!isLoading) {
      setIsConnected(false);
    }
  }, [healthStatus, isLoading, setIsConnected]);

  // Bottom navigation items
  const bottomNavItems = [
    {
      title: "History",
      icon: History,
      path: "/history",
    },
    {
      title: "Settings",
      icon: Settings,
      path: "/settings",
    },
  ];

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 h-screen bg-sidebar border-r border-sidebar-border transition-all duration-300",
        isCollapsed ? "w-16" : "w-64"
      )}
    >
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="flex items-center gap-3 p-4 h-16">
          <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          {!isCollapsed && (
            <div className="overflow-hidden">
              <h1 className="font-bold text-lg">TrackScanSee</h1>
            </div>
          )}
        </div>

        <Separator className="bg-sidebar-border" />

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors",
                  isActive && "bg-sidebar-primary text-sidebar-primary-foreground",
                  isCollapsed && "justify-center"
                )
              }
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && (
                <span className="text-sm font-medium truncate">{item.title}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 space-y-1">
          <Separator className="bg-sidebar-border mb-3" />
          
          {bottomNavItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors",
                  isActive && "bg-sidebar-primary text-sidebar-primary-foreground",
                  isCollapsed && "justify-center"
                )
              }
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && (
                <span className="text-sm font-medium truncate">{item.title}</span>
              )}
            </NavLink>
          ))}
        </div>

        {/* Connection Status */}
        {!isCollapsed && (
          <div className="p-4 border-t border-sidebar-border">
            <ConnectionStatus status={healthStatus || null} isLoading={isLoading} />
          </div>
        )}

        {/* Collapse Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          className="absolute -right-3 top-20 w-6 h-6 rounded-full border bg-background shadow-sm"
        >
          {isCollapsed ? (
            <ChevronRight className="w-3 h-3" />
          ) : (
            <ChevronLeft className="w-3 h-3" />
          )}
        </Button>
      </div>
    </aside>
  );
}

