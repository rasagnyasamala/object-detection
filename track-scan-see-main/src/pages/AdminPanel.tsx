import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { getApiConfig } from "@/lib/api-config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Loader2, Users, Trash2, RefreshCw, BarChart3, Settings, Shield, History, LogOut, Home, Server, Eye, Clock } from "lucide-react";

interface UserStats {
  id: string;
  name: string;
  email: string;
  totalDetections: number;
  todayDetections: number;
  isAdmin?: boolean;
  createdAt?: string;
}

interface SystemStats {
  totalUsers: number;
  totalDetections: number;
  todayDetections: number;
  gpuAvailable: boolean;
  modelLoaded: boolean;
  ocrEngine: string;
  uptime: number;
}

interface HistoryItem {
  id: string;
  type: string;
  filename: string;
  timestamp: string;
  detectionCount: number;
  avgConfidence: number;
}

export default function AdminPanel() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserStats[]>([]);
  const [systemStats, setSystemStats] = useState<SystemStats | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("users");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        fetchUsers(),
        fetchSystemStats(),
        fetchHistory()
      ]);
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      const response = await fetch(`${baseUrl}/api/auth/users`);
      const data = await response.json();
      
      if (response.ok) {
        setUsers(data.users || []);
      } else {
        // Use demo data if API fails
        setUsers([
          { id: "admin-001", name: "Admin", email: "admin@yolo.com", totalDetections: 0, todayDetections: 0, isAdmin: true, createdAt: "default" },
        ]);
      }
    } catch (err) {
      // Use demo data on error
      setUsers([
        { id: "admin-001", name: "Admin", email: "admin@yolo.com", totalDetections: 0, todayDetections: 0, isAdmin: true, createdAt: "default" },
      ]);
    }
  };

  const fetchSystemStats = async () => {
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      const response = await fetch(`${baseUrl}/api/stats`);
      if (response.ok) {
        const data = await response.json();
        setSystemStats({
          totalUsers: 0,
          totalDetections: data.totalDetections || 0,
          todayDetections: data.todayDetections || 0,
          gpuAvailable: false,
          modelLoaded: true,
          ocrEngine: "EasyOCR",
          uptime: 0
        });
      }
    } catch (err) {
      setSystemStats({
        totalUsers: 0,
        totalDetections: 0,
        todayDetections: 0,
        gpuAvailable: false,
        modelLoaded: true,
        ocrEngine: "EasyOCR",
        uptime: 0
      });
    }
  };

  const fetchHistory = async () => {
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      const response = await fetch(`${baseUrl}/api/history?limit=20`);
      const data = await response.json();
      
      if (response.ok) {
        setHistory(data.history || []);
      }
    } catch (err) {
      setHistory([]);
    }
  };

  const resetAllStats = async () => {
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      // Reset backend stats
      await fetch(`${baseUrl}/api/stats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset: true })
      });
    } catch (err) {
      console.error("Failed to reset backend stats");
    }
    
    // Reset local storage stats
    localStorage.setItem("detectionStats", JSON.stringify({
      totalDetections: 0,
      todayDetections: 0,
      lastReset: new Date().toISOString()
    }));
    
    // Refresh data
    await fetchData();
  };

  const clearAllHistory = async () => {
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      await fetch(`${baseUrl}/api/history`, {
        method: 'DELETE'
      });
      
      setHistory([]);
    } catch (err) {
      console.error("Failed to clear history");
    }
  };

  const deleteUser = async (userId: string, userName: string) => {
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      const response = await fetch(`${baseUrl}/api/auth/user/${userId}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        await fetchUsers();
      }
    } catch (err) {
      console.error("Failed to delete user");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleGoHome = () => {
    navigate("/");
  };

  const totalDetections = users.reduce((sum, u) => sum + u.totalDetections, 0) + (systemStats?.totalDetections || 0);
  const totalToday = users.reduce((sum, u) => sum + u.todayDetections, 0) + (systemStats?.todayDetections || 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* Header */}
      <header className="bg-white dark:bg-slate-800 border-b shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Shield className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">Admin Panel</h1>
                <p className="text-sm text-muted-foreground">System management and monitoring</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={handleGoHome}>
                <Home className="w-4 h-4 mr-2" />
                Go to Dashboard
              </Button>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-lg">
                <div className="w-8 h-8 bg-primary/20 rounded-full flex items-center justify-center">
                  <span className="text-sm font-medium text-primary">
                    {user?.name?.charAt(0).toUpperCase() || "A"}
                  </span>
                </div>
                <span className="text-sm font-medium">{user?.name || "Admin"}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={handleLogout}>
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6">
        {/* Stats Overview */}
        <div className="grid gap-4 md:grid-cols-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{users.length}</div>
              <p className="text-xs text-muted-foreground">Registered accounts</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Detections</CardTitle>
              <BarChart3 className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalDetections}</div>
              <p className="text-xs text-muted-foreground">All time</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Today's Detections</CardTitle>
              <Clock className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalToday}</div>
              <p className="text-xs text-muted-foreground">Last 24 hours</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">System Status</CardTitle>
              <Server className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-sm font-medium">Online</span>
              </div>
              <p className="text-xs text-muted-foreground">Model loaded</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="users" className="gap-2">
              <Users className="w-4 h-4" />
              Users
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-2">
              <History className="w-4 h-4" />
              Detection History
            </TabsTrigger>
            <TabsTrigger value="system" className="gap-2">
              <Settings className="w-4 h-4" />
              System
            </TabsTrigger>
          </TabsList>

          {/* Users Tab */}
          <TabsContent value="users">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>User Management</CardTitle>
                  <CardDescription>Manage user accounts and detection quotas</CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={fetchUsers} disabled={loading}>
                    <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="sm">
                        <Trash2 className="w-4 h-4 mr-2" />
                        Reset All Stats
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Reset All Detection Stats?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will reset all detection statistics to zero. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={resetAllStats} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                          Reset Stats
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead className="text-right">Total Detections</TableHead>
                      <TableHead className="text-right">Today's</TableHead>
                      <TableHead className="text-center">Role</TableHead>
                      <TableHead className="text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8">
                          <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : users.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          No users registered yet
                        </TableCell>
                      </TableRow>
                    ) : (
                      users.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.name}</TableCell>
                          <TableCell className="text-muted-foreground">{u.email}</TableCell>
                          <TableCell className="text-right">{u.totalDetections}</TableCell>
                          <TableCell className="text-right">{u.todayDetections}</TableCell>
                          <TableCell className="text-center">
                            {u.isAdmin ? (
                              <Badge variant="default" className="bg-primary">Admin</Badge>
                            ) : (
                              <Badge variant="secondary">User</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            {!u.isAdmin && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete User?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to delete user "{u.name}"? This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => deleteUser(u.id, u.name)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Detection History</CardTitle>
                  <CardDescription>Recent detection activities across the system</CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={fetchHistory} disabled={loading}>
                    <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="sm">
                        <Trash2 className="w-4 h-4 mr-2" />
                        Clear History
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Clear All Detection History?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete all detection records. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={clearAllHistory} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                          Clear History
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>File</TableHead>
                      <TableHead>Detections</TableHead>
                      <TableHead>Avg Confidence</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8">
                          <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : history.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          No detection history yet
                        </TableCell>
                      </TableRow>
                    ) : (
                      history.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <Badge variant="outline" className="capitalize">{item.type}</Badge>
                          </TableCell>
                          <TableCell className="font-medium max-w-[200px] truncate">{item.filename}</TableCell>
                          <TableCell className="text-right">{item.detectionCount}</TableCell>
                          <TableCell className="text-right">{(item.avgConfidence * 100).toFixed(1)}%</TableCell>
                          <TableCell className="text-muted-foreground">
                            {new Date(item.timestamp).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* System Tab */}
          <TabsContent value="system">
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Server className="w-5 h-5" />
                    Server Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Status</span>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      <div className="w-2 h-2 rounded-full bg-green-500 mr-2 animate-pulse" />
                      Online
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">GPU Available</span>
                    <Badge variant="outline">{systemStats?.gpuAvailable ? "Yes" : "No (CPU)"}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Model Loaded</span>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Yes</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">OCR Engine</span>
                    <Badge variant="secondary">{systemStats?.ocrEngine || "EasyOCR"}</Badge>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5" />
                    Detection Statistics
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Total Detections (All Time)</span>
                    <span className="font-medium">{systemStats?.totalDetections || 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Today's Detections</span>
                    <span className="font-medium">{systemStats?.todayDetections || 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Registered Users</span>
                    <span className="font-medium">{users.length}</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle>Admin Credentials</CardTitle>
                  <CardDescription>Default admin login credentials</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input value="admin@yolo.com" readOnly />
                    </div>
                    <div className="space-y-2">
                      <Label>Password</Label>
                      <Input value="admin123" type="password" readOnly />
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mt-4">
                    Default credentials are set for demonstration purposes. In production, change these immediately.
                  </p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

