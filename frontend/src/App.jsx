import ServiceDetails from "./pages/ServiceDetails";
import Dashboard from "./pages/Dashboard";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import AuthPage from "./pages/AuthPage";
import Marketplace from "./pages/Marketplace";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Navbar />

        <main className="container">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/services" element={<Marketplace />} />
            <Route path="/login" element={<AuthPage key="login" />} />
            <Route
              path="/register"
              element={<AuthPage key="register" registering />}
            />

            <Route
              path="/services/:id"
              element={<ServiceDetails />}
            />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="*"
              element={
                <section>
                  <h1>Page not found</h1>
                  <Link to="/">Return home</Link>
                </section>
              }
            />
          </Routes>
        </main>

        <footer>
          Book2Today · Discover. Connect. Book.
        </footer>
      </AuthProvider>
    </BrowserRouter>
  );
}
