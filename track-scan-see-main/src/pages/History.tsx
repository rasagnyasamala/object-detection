import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Image, Video, Download, Trash2, Eye, Calendar, Filter, Loader2 } from "lucide-react";
import { ConfidenceBadge } from "@/components/detection/ConfidenceBadge";
import { getApiConfig } from "@/lib/api-config";

interface HistoryItem {
  id: string;
  type: "image" | "video" | "traffic";
  filename: string;
  timestamp: string;
  detectionCount: number;
  avgConfidence: number;
  classes: string[];
  plates?: string[];
  processingTime?: number;
}

export default function History() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "image" | "video" | "traffic">("all");
  const [classFilter, setClassFilter] = useState<string>("all");

  // Fetch history from backend
  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      const response = await fetch(`${baseUrl}/api/history?limit=100`);
      const data = await response.json();
      
      if (response.ok && data.success) {
        setHistory(data.history || []);
      } else {
        setError(data.error || "Failed to fetch history");
        setHistory([]);
      }
    } catch (err) {
      console.error("Error fetching history:", err);
      setError("Failed to connect to server");
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

  const deleteHistoryItem = async (historyId: string) => {
    if (!confirm("Are you sure you want to delete this history item?")) {
      return;
    }
    
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      const response = await fetch(`${baseUrl}/api/history/${historyId}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        fetchHistory();
      }
    } catch (err) {
      console.error("Error deleting history item:", err);
    }
  };

  const clearAllHistory = async () => {
    if (!confirm("Are you sure you want to clear ALL history? This cannot be undone.")) {
      return;
    }
    
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      const response = await fetch(`${baseUrl}/api/history`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        setHistory([]);
      }
    } catch (err) {
      console.error("Error clearing history:", err);
    }
  };

  // Get unique classes from history
  const allClasses = Array.from(
    new Set(history.flatMap((item) => item.classes || []))
  );

  // Filter history
  const filteredHistory = history.filter((item) => {
    const matchesSearch =
      item.filename?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.plates?.some((p: string) => p.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesType = typeFilter === "all" || item.type === typeFilter;
    const matchesClass =
      classFilter === "all" || (item.classes || []).includes(classFilter);

    return matchesSearch && matchesType && matchesClass;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Detection History</h1>
          <p className="text-muted-foreground">
            View and manage your past detection results
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchHistory} disabled={loading}>
            <Filter className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          {history.length > 0 && (
            <Button variant="outline" onClick={clearAllHistory}>
              <Trash2 className="w-4 h-4 mr-2" />
              Clear All
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by filename or plate number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={typeFilter} onValueChange={(v: "all" | "image" | "video" | "traffic") => setTypeFilter(v)}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="image">Images</SelectItem>
                <SelectItem value="video">Videos</SelectItem>
                <SelectItem value="traffic">Traffic</SelectItem>
              </SelectContent>
            </Select>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {allClasses.map((cls) => (
                  <SelectItem key={cls} value={cls} className="capitalize">
                    {cls.replace("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Results Table */}
      <Card>
        <CardHeader>
          <CardTitle>Results ({filteredHistory.length})</CardTitle>
          <CardDescription>
            Click on a row to view detailed results
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Loading history...</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-12 text-destructive">
              <Filter className="w-12 h-12 mb-4" />
              <p className="text-lg font-medium">Error loading history</p>
              <p className="text-sm">{error}</p>
              <Button variant="outline" className="mt-4" onClick={fetchHistory}>
                Try Again
              </Button>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Filter className="w-12 h-12 mb-4" />
              <p className="text-lg font-medium">No results found</p>
              <p className="text-sm">Try adjusting your search or filters</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Detections</TableHead>
                  <TableHead>Confidence</TableHead>
                  <TableHead>Classes</TableHead>
                  <TableHead>Plates</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredHistory.map((item) => (
                  <TableRow key={item.id} className="cursor-pointer">
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {item.type === "image" || item.type === "traffic" ? (
                          <Image className="w-4 h-4 text-primary" />
                        ) : (
                          <Video className="w-4 h-4 text-accent" />
                        )}
                        <span className="font-medium">{item.filename}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {item.timestamp}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{item.detectionCount}</Badge>
                    </TableCell>
                    <TableCell>
                      <ConfidenceBadge confidence={item.avgConfidence} size="sm" />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {item.classes.slice(0, 3).map((cls) => (
                          <Badge key={cls} variant="outline" className="text-xs capitalize">
                            {cls.replace("_", " ")}
                          </Badge>
                        ))}
                        {item.classes.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{item.classes.length - 3}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {item.plates && item.plates.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {item.plates.slice(0, 2).map((plate) => (
                            <Badge key={plate} className="font-mono text-xs bg-detection-plate/20 text-detection-plate">
                              {plate}
                            </Badge>
                          ))}
                          {item.plates.length > 2 && (
                            <Badge variant="outline" className="text-xs">
                              +{item.plates.length - 2}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon">
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon">
                          <Download className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteHistoryItem(item.id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Export Options */}
      <div className="flex justify-end gap-2">
        <Button variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Export as CSV
        </Button>
        <Button variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Export as JSON
        </Button>
      </div>
    </div>
  );
}
