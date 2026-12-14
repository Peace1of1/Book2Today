import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        Book<span>2</span>Today
      </Link>

      <nav aria-label="Main navigation">
        <NavLink to="/services">Explore Services</NavLink>

        {user ? (
          <>
            <NavLink to="/dashboard">Dashboard</NavLink>
            <button onClick={logout}>Log out</button>
          </>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <Link className="button" to="/register">
              Get Started
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
