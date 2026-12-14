import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header className="navbar">
      <Link to="/" className="brand">JobTrack</Link>
      {user && (
        <div className="nav-right">
          <span className="muted">Hi, {user.name}</span>
          <button className="btn ghost" onClick={logout}>Log out</button>
        </div>
      )}
    </header>
  );
}
