import { createFileRoute } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/auth/RouteGuards";
import Customers from "@/pages/Customers";

export const Route = createFileRoute("/customers")({
  component: () => (
    <ProtectedRoute>
      <Customers />
    </ProtectedRoute>
  ),
});
