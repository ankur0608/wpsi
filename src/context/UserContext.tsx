"use client";
import React, { createContext, useContext, useState, useEffect } from 'react';

interface User {
  id: string;
  email: string;
  username?: string | null;
  name: string;
  level: number;
  xp: number;
  availableXp?: number;
  totalEarnedXp?: number;
  totalAssessedPenaltyXp?: number;
  totalSpentXp?: number;
  netXp?: number;
  weeklyMocksCompleted?: number;
  weeklyMocks80Plus?: number;
  pendingCheatingViolations?: number;
  coins: number;
  streak: number;
  bestStreak: number;
  totalStudyDays: number;
  planType?: string;
  image?: string;
  mobile?: string | null;
  birthdate?: Date | string | null;
  gender?: string | null;
  referredBy?: string | null;
  examId?: string | null;
  exams?: any[]; // You can type this better with an Exam interface if you have one
  examPlans?: Record<string, string>;
  purchasedSubjectIds?: string[];
}

interface UserContextType {
  user: User | null;
  loading: boolean;
  refreshUser: () => Promise<User | null>;
  updateUser: (userData: Partial<User>) => Promise<User | null>;
  switchExam: (examId: string) => Promise<void>;
  logout: () => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const response = await fetch('/api/user/profile', {
        method: 'GET',
        cache: 'no-store',
      });

      if (response.status === 401) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('mcqp_offline_user');
        }
        setUser(null);
        return null;
      }

      if (!response.ok) {
        if (typeof window !== 'undefined') {
          try {
            const cached = localStorage.getItem('mcqp_offline_user');
            if (cached) {
              const parsed = JSON.parse(cached) as User;
              setUser(parsed);
              return parsed;
            }
          } catch {}
        }
        setUser(null);
        return null;
      }

      const json = await response.json();
      const nextUser = json.data ?? null;
      if (nextUser && typeof window !== 'undefined') {
        try {
          localStorage.setItem('mcqp_offline_user', JSON.stringify(nextUser));
        } catch {}
      }
      setUser(nextUser);
      return nextUser;
    } catch (error) {
      console.error('Failed to fetch user:', error);
      if (typeof window !== 'undefined') {
        try {
          const cached = localStorage.getItem('mcqp_offline_user');
          if (cached) {
            const parsed = JSON.parse(cached) as User;
            setUser(parsed);
            return parsed;
          }
        } catch {}
      }
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && !navigator.onLine) {
      try {
        const cached = localStorage.getItem('mcqp_offline_user');
        if (cached) {
          setUser(JSON.parse(cached) as User);
          setLoading(false);
          return;
        }
      } catch {}
    }
    void refreshUser();
  }, []);

  const updateUser = async (userData: Partial<User>) => {
    try {
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      });

      if (response.status === 401) {
        setUser(null);
        return null;
      }

      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error || 'Failed to update user profile');
      }

      if (json.data) {
        setUser(json.data);
        return json.data;
      }

      return null;
    } catch (error) {
      console.error('Failed to update user:', error);
      throw error instanceof Error ? error : new Error('Failed to update user profile');
    }
  };

  const switchExam = async (examId: string) => {
    try {
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examId: examId }),
      });
      if (response.ok) {
        const json = await response.json();
        if (json.data) setUser(json.data);
      }
    } catch (error) {
      console.error('Failed to switch exam:', error);
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
      });
    } catch (error) {
      console.error('Failed to logout:', error);
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('mcqp_offline_user');
      }
      setUser(null);
    }
  };

  return (
    <UserContext.Provider value={{ user, loading, refreshUser, updateUser, switchExam, logout }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}
