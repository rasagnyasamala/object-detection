import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatsCard } from "@/components/detection/StatsCard";
import {
  Image,
  Video,
  Car,
  Camera,
  ArrowRight,
  Zap,
  User,
  PawPrint,
  CreditCard,
} from "lucide-react";

// Import stats utilities
import { resetDetectionStats } from "@/lib/stats";
import { useAuth } from "@/contexts/AuthContext";
import { useStats } from "@/contexts/StatsContext";

const recentDetections = [
  { id: 1, type: "Person", confidence: 0.96, time: "2 min ago", category: "person" },
  { id: 2, type: "Car", confidence: 0.92, time: "5 min ago", category: "vehicle" },
  { id: 3, type: "Dog", confidence: 0.88, time: "12 min ago", category: "animal" },
  { id: 4, type: "License Plate", confidence: 0.85, time: "15 min ago", category: "plate", plateText: "MH12AB1234" },
];

const quickActions = [
  {
    title: "Image Detection",
    description: "Upload images for instant object detection",
    icon: Image,
    path: "/image",
    color: "from-primary to-primary/70",
  },
  {
    title: "Traffic Detection",
    description: "Analyze traffic with license plate OCR",
    icon: Car,
    path: "/traffic",
    color: "from-detection-vehicle to-detection-vehicle/70",
  },
  {
    title: "Live Webcam",
    description: "Real-time detection from camera feed",
    icon: Camera,
    path: "/webcam",
    color: "from-detection-animal to-detection-animal/70",
  },

];

export default function Dashboard() {
  const { user, isAuthenticated } = useAuth();
  const { stats, refreshStats } = useStats();
  const [lastUserId, setLastUserId] = useState<string | null>(() => {
    // Initialize from localStorage on first render
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      try {
        const currentUser = JSON.parse(storedUser);
        return currentUser.id || null;
      } catch {
        return null;
      }
    }
    return null;
  });
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  
  // Refresh stats when component mounts and when user logs in
  useEffect(() => {
    // Skip the first render to avoid resetting stats immediately
    if (isInitialLoad) {
      setIsInitialLoad(false);
      return;
    }
    
    // Check if this is a new login by comparing with previous user
    const storedUser = localStorage.getItem("user");
    if (storedUser && isAuthenticated) {
      try {
        const currentUser = JSON.parse(storedUser);
        // If user changed, reset stats for the new user
        if (currentUser.id !== lastUserId && lastUserId !== null) {
          // New user login - reset stats
          resetDetectionStats();
          refreshStats();
        }
        // Always update lastUserId
        setLastUserId(currentUser.id);
      } catch {
        refreshStats();
      }
    } else if (!isAuthenticated) {
      // User not authenticated, reset stats
      resetDetectionStats();
      refreshStats();
      setLastUserId(null);
    }
  }, [user, isAuthenticated, lastUserId, isInitialLoad]);
  
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "person": return <User className="w-4 h-4 text-detection-person" />;
      case "animal": return <PawPrint className="w-4 h-4 text-detection-animal" />;
      case "vehicle": return <Car className="w-4 h-4 text-detection-vehicle" />;
      case "plate": return <CreditCard className="w-4 h-4 text-detection-plate" />;
      default: return <Target className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/10 via-accent/5 to-background p-8 border">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
            <Zap className="w-4 h-4" />
            GPU Accelerated
          </div>
          <h1 className="text-4xl font-bold tracking-tight mb-4">
            YOLOv8 Object Detection
          </h1>
          <p className="text-lg text-muted-foreground mb-6">
            Real-time detection of people, animals, vehicles, and license plates
            with up to 98% accuracy using state-of-the-art deep learning.
          </p>
          <div className="flex gap-3">
            <Button asChild size="lg">
              <Link to="/image">
                Start Detecting
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to="/settings">Configure</Link>
            </Button>
          </div>
        </div>
        
        {/* Background decoration */}
        <div className="absolute right-0 top-0 w-1/2 h-full opacity-20">
          <div className="absolute right-12 top-12 w-32 h-32 rounded-full border-4 border-primary" />
          <div className="absolute right-24 bottom-12 w-48 h-48 rounded-full border-4 border-accent" />
          <div className="absolute right-48 top-24 w-16 h-16 rounded-full bg-primary/30" />
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-1">
        <StatsCard
          title="Today's Detections"
          value={stats.todayDetections}
          description="Last 24 hours"
          icon={Zap}
          trend={{ value: 8, isPositive: true }}
        />
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-2xl font-semibold mb-4">Quick Actions</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((action) => (
            <Link key={action.path} to={action.path}>
              <Card className="h-full hover:shadow-lg hover:border-primary/50 transition-all cursor-pointer group">
                <CardHeader>
                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br ${action.color} flex items-center justify-center mb-2 group-hover:scale-110 transition-transform`}
                  >
                    <action.icon className="w-6 h-6 text-white" />
                  </div>
                  <CardTitle className="text-lg">{action.title}</CardTitle>
                  <CardDescription>{action.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Detections */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-semibold">Recent Detections</h2>
          <Button variant="ghost" asChild>
            <Link to="/history">
              View All
              <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </Button>
        </div>
        <Card>
          <CardContent className="p-0">
            <div className="divide-y">
              {recentDetections.map((detection) => (
                <div
                  key={detection.id}
                  className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {getCategoryIcon(detection.category)}
                    <div>
                      <p className="font-medium">{detection.type}</p>
                      {detection.plateText && (
                        <p className="text-sm font-mono text-muted-foreground">
                          {detection.plateText}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-medium text-success">
                      {Math.round(detection.confidence * 100)}%
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {detection.time}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
