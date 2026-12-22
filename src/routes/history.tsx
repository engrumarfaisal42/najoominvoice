import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/auth/RouteGuards";
import History from "@/pages/History";

export const Route = createFileRoute("/history")({
  component: () => (
    <ProtectedRoute>
      <History />
    </ProtectedRoute>
  ),
});
