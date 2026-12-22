import { createFileRoute } from "@tanstack/react-router";
import { PublicRoute } from "@/components/auth/RouteGuards";
import Login from "@/pages/Login";

export const Route = createFileRoute("/login")({
  component: () => (
    <PublicRoute>
      <Login />
    </PublicRoute>
  ),
});
