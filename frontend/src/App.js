import React, { useState, useEffect, createContext, useContext } from "react";
import "./styles.css";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
  useNavigate,
  useLocation,
  Navigate,
} from "react-router-dom";
import { setAuthToken } from "./services/api";

import Register from "./pages/Register";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import Books from "./pages/Books";
import HomeDashboard from "./pages/HomeDashboard";
import Admin from "./pages/Admin";
import AdminDashboard from "./pages/AdminDashboard";
import BookDetail from "./pages/BookDetail";
import AddEditBook from "./pages/AddEditBook";
import Users from "./pages/Users";
import Discovery from "./pages/Discovery";

// --- User Context for Auth State ---
const UserContext = createContext();
export const useUser = () => useContext(UserContext);

function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    const token = localStorage.getItem("token");
    if (stored) setUser(JSON.parse(stored));
    if (token) setAuthToken(token);
  }, []);

  const login = (userObj, token) => {
    setUser(userObj);
    localStorage.setItem("user", JSON.stringify(userObj));
    localStorage.setItem("token", token);
    setAuthToken(token);
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    setAuthToken(null);
  };

  return (
    <UserContext.Provider value={{ user, login, logout }}>
      <Router>
        <AppLayout />
      </Router>
    </UserContext.Provider>
  );
}

function RequireAuth({ children }) {
  const { user } = useUser();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function RequireAdmin({ children }) {
  const { user } = useUser();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

function AppLayout() {
  const { user } = useUser();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!user) return;

    // ✅ Admin always goes to admin dashboard
    if (user.role === "admin") {
      if (location.pathname === "/" || location.pathname === "/login" || location.pathname === "/register") {
        navigate("/admin/dashboard", { replace: true });
      }
      return;
    }

    // ✅ Normal users go to HOME (you said Home got "gone")
    if (user.role !== "admin") {
      if (location.pathname === "/login" || location.pathname === "/register") {
        navigate("/", { replace: true });
      }
    }
  }, [user, location.pathname, navigate]);

  return (
    <div className="App enhanced-app">
      <Sidebar />

      <div className="main-area" style={{ width: "100%" }}>
        <Header />

        {/* ✅ THIS is what makes every page as wide as My Books */}
        <main className="main-content">
          <Routes>
            {/* Normal user routes */}
            <Route
              path="/"
              element={
                <RequireAuth>
                  <HomeDashboard />
                </RequireAuth>
              }
            />
            <Route
              path="/books"
              element={
                <RequireAuth>
                  <Books />
                </RequireAuth>
              }
            />
            <Route
              path="/books/:id"
              element={
                <RequireAuth>
                  <BookDetail />
                </RequireAuth>
              }
            />
            <Route
              path="/books/add"
              element={
                <RequireAuth>
                  <AddEditBook />
                </RequireAuth>
              }
            />
            <Route
              path="/books/edit/:id"
              element={
                <RequireAuth>
                  <AddEditBook />
                </RequireAuth>
              }
            />
            <Route
              path="/discovery"
              element={
                <RequireAuth>
                  <Discovery />
                </RequireAuth>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <Profile />
                </RequireAuth>
              }
            />

            {/* Auth routes */}
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />

            {/* Admin routes */}
            <Route
              path="/admin/dashboard"
              element={
                <RequireAdmin>
                  <AdminDashboard />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <Admin />
                </RequireAdmin>
              }
            />

            {/* Optional */}
            <Route
              path="/users"
              element={
                <RequireAdmin>
                  <Users />
                </RequireAdmin>
              }
            />

            {/* fallback */}
            <Route path="*" element={<Navigate to={user?.role === "admin" ? "/admin/dashboard" : "/"} replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

// --- Sidebar ---
function Sidebar() {
  const { user, logout } = useUser();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = user && user.role === "admin";

  return (
    <aside className="sidebar">
      <div className="sidebar-logo" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
        <img src="/logo.png" alt="ReaderBoxd Logo" style={{ width: 40, height: 40, display: "block" }} />
        <span style={{ fontWeight: 700, fontSize: 22, color: "#fff", letterSpacing: "0.03em" }}>ReaderBoxd</span>
      </div>

      <nav className="sidebar-nav">
        {!user && (
          <>
            <Link className={location.pathname === "/register" ? "active" : ""} to="/register">
              Register
            </Link>
            <Link className={location.pathname === "/login" ? "active" : ""} to="/login">
              Login
            </Link>
          </>
        )}

        {user && !isAdmin && (
          <>
            <Link className={location.pathname === "/" ? "active" : ""} to="/">
              Home
            </Link>
            <Link className={location.pathname.startsWith("/books") ? "active" : ""} to="/books">
              My Books
            </Link>
            <Link className={location.pathname === "/discovery" ? "active" : ""} to="/discovery">
              Discover
            </Link>
            <Link className={location.pathname === "/profile" ? "active" : ""} to="/profile">
              Profile
            </Link>
          </>
        )}

        {user && isAdmin && (
          <>
            <Link className={location.pathname === "/admin/dashboard" ? "active" : ""} to="/admin/dashboard">
              Admin Dashboard
            </Link>
            <Link className={location.pathname === "/admin" ? "active" : ""} to="/admin">
              AI Query Agent
            </Link>
            <Link className={location.pathname === "/profile" ? "active" : ""} to="/profile">
              Profile
            </Link>
          </>
        )}
      </nav>

      {user && (
        <div
          className="sidebar-user"
          style={{
            marginTop: "auto",
            padding: "1.5rem 0 0.7rem 0",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            gap: "0.6rem",
            alignItems: "center",
          }}
        >
          {user.avatar && user.avatar !== "/default-avatar.png" && (
            <img src={user.avatar} alt="avatar" className="avatar" style={{ marginBottom: "0.5rem" }} />
          )}
          <div style={{ color: "#fff", fontWeight: 600, fontSize: "1rem" }}>{user.name}</div>
          <button
            className="btn secondary"
            style={{ width: "100%", maxWidth: 180, fontWeight: 700 }}
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Logout
          </button>
        </div>
      )}
    </aside>
  );
}

// --- Header ---
function Header() {
  const { user } = useUser();
  const navigate = useNavigate();

  return (
    <header className="App-header enhanced-header">
      <div className="header-bar" style={{ width: "100%" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <img src="/logo.png" alt="ReaderBoxd Logo" style={{ width: 36, height: 36, display: "inline-block", verticalAlign: "middle" }} />
          <h1 className="logo" style={{ margin: 0 }} onClick={() => navigate(user?.role === "admin" ? "/admin/dashboard" : "/")}>
            ReaderBoxd
          </h1>
        </div>

        <div
          className="header-actions"
          style={{
            marginLeft: "auto",
            display: "flex",
            alignItems: "center",
            gap: "1.2rem",
            justifyContent: "flex-end",
            flex: "1 1 0",
            minWidth: 0,
          }}
        >
          {user?.avatar && user.avatar !== "/default-avatar.png" && (
            <img
              src={user.avatar}
              alt="avatar"
              className="avatar"
              style={{ cursor: "pointer", marginLeft: "auto", boxShadow: "0 2px 8px rgba(79,158,247,0.13)" }}
              onClick={() => navigate("/profile")}
            />
          )}
        </div>
      </div>
    </header>
  );
}

export default App;
