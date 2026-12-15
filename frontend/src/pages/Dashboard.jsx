import { useAuth } from "../context/useAuth";
import ProviderDashboard from "./ProviderDashboard";
import CustomerDashboard from "./CustomerDashboard";

export default function Dashboard() {
  const { user } = useAuth();

  return user.role === "provider"
    ? <ProviderDashboard />
    : <CustomerDashboard />;
}
