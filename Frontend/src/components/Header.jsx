export default function Header({ isAuthed, onLogout }) {
  return (
    <header className="app-header">
      <div>
        <p className="eyebrow">Election Operations</p>
        <h1>Live Polling Control Room</h1>
      </div>
      <div className="header-actions">
        <span className={`status-dot ${isAuthed ? "online" : "offline"}`}>
          {isAuthed ? "Authenticated" : "Not Signed In"}
        </span>
        {isAuthed && (
          <button type="button" className="ghost-btn" onClick={onLogout}>
            Sign Out
          </button>
        )}
      </div>
    </header>
  );
}
