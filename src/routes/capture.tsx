import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/auth/RouteGuards";
import Capture from "@/pages/Capture";

export const Route = createFileRoute("/capture")({
  component: () => (
    <ProtectedRoute>
      <Capture />
    </ProtectedRoute>
  ),
});
