import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { getUser } from '../auth.js';

export default function Navbar() {
  const navigate = useNavigate();
  const [user, setUser] = useState(getUser);

  useEffect(() => {
    const sync = () => setUser(getUser());
    window.addEventListener('storage', sync);
    window.addEventListener('auth-changed', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('auth-changed', sync);
    };
  }, []);

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    window.dispatchEvent(new Event('auth-changed'));
    navigate('/login');
  }

  return (
    <header className="navbar">
      <Link className="navbar-brand" to="/">
        <span className="navbar-mark">E</span>
        <span>EventFlow EMS</span>
      </Link>

      <nav className="navbar-links">
        <NavLink className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`} to="/">Home</NavLink>
        <NavLink className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`} to="/console">Live Console</NavLink>
        <NavLink className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`} to="/tasks">Tasks &amp; Templates</NavLink>
        {user ? (
          <>
            <span className="navbar-user">{user.email} · {user.role}</span>
            <button className="btn-small" type="button" onClick={logout}>Logout</button>
          </>
        ) : (
          <>
            <NavLink className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`} to="/login">Login</NavLink>
            <NavLink className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`} to="/register">Register</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}
