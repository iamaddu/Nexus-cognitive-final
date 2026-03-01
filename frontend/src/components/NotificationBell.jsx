import { useState, useEffect, useRef } from 'react';
import API from '../api/axios';

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await API.get('/notifications');
      setNotifications(res.data.notifications || []);
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await API.patch('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch {}
  };

  const unread = notifications.filter(n => !n.read).length;

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button style={b.bell} onClick={() => { setOpen(!open); if (!open && unread > 0) markAllRead(); }}>
        🔔
        {unread > 0 && <span style={b.badge}>{unread}</span>}
      </button>

      {open && (
        <div style={b.dropdown}>
          <div style={b.header}>
            <span style={{ fontWeight: 700, color: '#a5b4fc' }}>Notifications</span>
            {unread > 0 && <span style={{ color: '#6366f1', fontSize: 12, cursor: 'pointer' }} onClick={markAllRead}>Mark all read</span>}
          </div>
          {notifications.length === 0 ? (
            <div style={b.empty}>No notifications yet</div>
          ) : (
            <div style={b.list}>
              {notifications.slice(0, 10).map((n, i) => (
                <div key={i} style={{ ...b.item, backgroundColor: n.read ? 'transparent' : '#12122a' }}>
                  <div style={b.msg}>{n.message}</div>
                  <div style={b.time}>{new Date(n.createdAt).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const b = {
  bell:     { position: 'relative', background: 'none', border: '1px solid #2a2a4a', borderRadius: 8, padding: '8px 12px', cursor: 'pointer', fontSize: 16, color: '#fff' },
  badge:    { position: 'absolute', top: -6, right: -6, backgroundColor: '#ef4444', color: '#fff', borderRadius: '50%', width: 18, height: 18, fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 },
  dropdown: { position: 'absolute', right: 0, top: 44, width: 320, backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', borderRadius: 12, zIndex: 1000, boxShadow: '0 8px 32px rgba(0,0,0,0.5)' },
  header:   { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderBottom: '1px solid #1e1e3a' },
  list:     { maxHeight: 320, overflowY: 'auto' },
  item:     { padding: '12px 16px', borderBottom: '1px solid #1a1a2e', transition: 'background 0.2s' },
  msg:      { color: '#ccc', fontSize: 13, lineHeight: 1.4 },
  time:     { color: '#555', fontSize: 11, marginTop: 4 },
  empty:    { padding: 24, textAlign: 'center', color: '#555', fontSize: 13 },
};