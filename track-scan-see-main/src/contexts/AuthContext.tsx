import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { getApiConfig } from "@/lib/api-config";

interface User {
  id: string;
  name: string;
  email: string;
  isAdmin?: boolean;
  totalDetections?: number;
  todayDetections?: number;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (name: string, email: string, password: string) => Promise<boolean>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Computed admin status
  const isAdmin = user?.isAdmin === true;

  useEffect(() => {
    // Check if user is already authenticated
    const storedUser = localStorage.getItem("user");
    const authStatus = localStorage.getItem("isAuthenticated");
    if (storedUser && authStatus === "true") {
      try {
        setUser(JSON.parse(storedUser));
        setIsAuthenticated(true);
      } catch {
        localStorage.removeItem("user");
        localStorage.removeItem("isAuthenticated");
      }
    }
    setLoading(false);
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        localStorage.setItem("isAuthenticated", "true");
        localStorage.setItem("user", JSON.stringify(data.user));
        setIsAuthenticated(true);
        setUser(data.user);
        console.log("Login successful, user:", data.user);
        return true;
      } else {
        console.log("Login failed:", data.error || "Unknown error");
        return false;
      }
    } catch (error) {
      console.error("Login error:", error);
      // Fallback to demo mode if backend is not available
      if (email && password) {
        const demoUser = { id: "demo-1", name: "Demo User", email: email, isAdmin: false };
        localStorage.setItem("isAuthenticated", "true");
        localStorage.setItem("user", JSON.stringify(demoUser));
        setIsAuthenticated(true);
        setUser(demoUser);
        return true;
      }
      return false;
    }
  };

  const signup = async (name: string, email: string, password: string): Promise<boolean> => {
    try {
      const apiConfig = getApiConfig();
      const baseUrl = apiConfig.baseUrl || "";
      
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        console.log("Signup successful, please login");
        return true;
      } else {
        console.log("Signup failed:", data.error || "Unknown error");
        return false;
      }
    } catch (error) {
      console.error("Signup error:", error);
      // Fallback to demo mode
      if (name && email && password) {
        console.log("Signup successful (demo mode), please login");
        return true;
      }
      return false;
    }
  };

  const logout = (): void => {
    localStorage.removeItem("isAuthenticated");
    localStorage.removeItem("user");
    // Clear detection stats on logout
    localStorage.removeItem("detection_stats");
    localStorage.removeItem("detection_stats_date");
    setIsAuthenticated(false);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        isAdmin,
        login,
        signup,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
