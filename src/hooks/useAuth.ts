"use client";
import { useQuery } from "@tanstack/react-query";
import { AuthService } from "@/services/auth.service";

export function useAuth() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["me"],
    queryFn: () => AuthService.me(),
    retry: false,
  });

  // The API response structure is { data: { ...user fields } }
  const userData = data?.data;

  return {
    user: userData,
    isLoading,
    isAuthenticated: !!data,
  };
}