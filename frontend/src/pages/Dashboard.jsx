import { useAuth } from "../context/useAuth";
import ProviderDashboard from "./ProviderDashboard";

export default function Dashboard() {
  const { user } = useAuth();

  if (user.role === "provider") {
    return <ProviderDashboard />;
  }

  return (
    <section className="section">
      <h1>Welcome, {user.name}</h1>
      <p>Your customer dashboard is coming next.</p>
    </section>
  );
}
