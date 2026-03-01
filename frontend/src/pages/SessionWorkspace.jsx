import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { io } from 'socket.io-client';
import API from '../api/axios';

const TABS = [
  { id: 'video',       icon: '🎥', label: 'Video' },
  { id: 'code',        icon: '💻', label: 'Code' },
  { id: 'whiteboard',  icon: '🎨', label: 'Board' },
  { id: 'chat',        icon: '💬', label: 'Chat' },
];

// ─── WebRTC Video Component ───────────────────────────────────────
function VideoCall({ socketRef, sessionId, userName }) {
  const localVideoRef  = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerRef        = useRef(null);
  const localStreamRef = useRef(null);
  const targetIdRef    = useRef(null);

  const [callState, setCallState]           = useState('idle');
  const [isMuted, setIsMuted]               = useState(false);
  const [isCamOff, setIsCamOff]             = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [remoteUserName, setRemoteUserName] = useState('');
  const [errorMsg, setErrorMsg]             = useState('');

  const ICE_SERVERS = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ]
  };

  const getSocket = () => socketRef.current;

  const startLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    } catch (err) {
      setErrorMsg('Camera/mic access denied. Please allow permissions and refresh.');
      setCallState('error');
      return null;
    }
  };

  const createPeer = (stream) => {
    if (peerRef.current) { peerRef.current.close(); }

    const peer = new RTCPeerConnection(ICE_SERVERS);
    stream.getTracks().forEach(track => peer.addTrack(track, stream));

    peer.ontrack = (e) => {
      console.log('Got remote track!', e.streams);
      if (remoteVideoRef.current && e.streams[0]) {
        remoteVideoRef.current.srcObject = e.streams[0];
      }
      setCallState('connected');
    };

    peer.onicecandidate = (e) => {
      if (e.candidate && targetIdRef.current && getSocket()) {
        getSocket().emit('webrtc_ice_candidate', {
          targetId: targetIdRef.current,
          candidate: e.candidate,
        });
      }
    };

    peer.onconnectionstatechange = () => {
      console.log('Peer connection state:', peer.connectionState);
      if (peer.connectionState === 'disconnected' || peer.connectionState === 'failed') {
        setCallState('idle');
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      }
    };

    peerRef.current = peer;
    return peer;
  };

  useEffect(() => {
    // Wait for socket to be available, then set up listeners
    const setupListeners = () => {
      const socket = getSocket();
      if (!socket) { setTimeout(setupListeners, 300); return; }

      console.log('Setting up WebRTC listeners on socket:', socket.id);

      // Someone else joined and is ready → we make the offer
      socket.on('webrtc_user_ready', async ({ socketId, userName: remoteName }) => {
        console.log('webrtc_user_ready from:', socketId);
        setRemoteUserName(remoteName);
        setCallState('connecting');

        const stream = localStreamRef.current || await startLocalStream();
        if (!stream) return;

        targetIdRef.current = socketId;
        const peer = createPeer(stream);

        const offer = await peer.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
        await peer.setLocalDescription(offer);

        socket.emit('webrtc_offer', { targetId: socketId, offer, fromName: userName });
      });

      // We received an offer → send answer
      socket.on('webrtc_offer', async ({ offer, fromId, fromName }) => {
        console.log('webrtc_offer from:', fromId);
        setRemoteUserName(fromName);
        setCallState('connecting');

        const stream = localStreamRef.current || await startLocalStream();
        if (!stream) return;

        targetIdRef.current = fromId;
        const peer = createPeer(stream);

        await peer.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);

        socket.emit('webrtc_answer', { targetId: fromId, answer });
      });

      // Answer received
      socket.on('webrtc_answer', async ({ answer, fromId }) => {
        console.log('webrtc_answer from:', fromId);
        if (peerRef.current) {
          await peerRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        }
      });

      // ICE candidate
      socket.on('webrtc_ice_candidate', async ({ candidate, fromId }) => {
        if (peerRef.current && candidate) {
          try { await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate)); }
          catch (e) { console.warn('ICE error:', e); }
        }
      });

      // Peer left
      socket.on('webrtc_peer_left', ({ socketId }) => {
        console.log('Peer left:', socketId);
        setCallState('idle');
        setRemoteUserName('');
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
        if (peerRef.current) { peerRef.current.close(); peerRef.current = null; }
      });
    };

    setupListeners();

    return () => {
      const socket = getSocket();
      if (socket) {
        socket.off('webrtc_user_ready');
        socket.off('webrtc_offer');
        socket.off('webrtc_answer');
        socket.off('webrtc_ice_candidate');
        socket.off('webrtc_peer_left');
      }
      // Stop local stream on unmount
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);  // only run once

  const joinCall = async () => {
    const socket = getSocket();
    if (!socket) { alert('Not connected yet. Please wait.'); return; }
    setCallState('connecting');
    const stream = await startLocalStream();
    if (!stream) return;
    // Tell others we're ready
    console.log('Emitting webrtc_ready');
    socket.emit('webrtc_ready', { sessionId, userName });
  };

  const leaveCall = () => {
    const socket = getSocket();
    if (peerRef.current) { peerRef.current.close(); peerRef.current = null; }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current)  localVideoRef.current.srcObject  = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (socket) socket.emit('webrtc_leave', { sessionId });
    setCallState('idle');
    setRemoteUserName('');
    targetIdRef.current = null;
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(t => { t.enabled = !t.enabled; });
      setIsMuted(m => !m);
    }
  };

  const toggleCamera = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach(t => { t.enabled = !t.enabled; });
      setIsCamOff(c => !c);
    }
  };

  const toggleScreenShare = async () => {
    if (!peerRef.current) return;
    if (isScreenSharing) {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const videoTrack = stream.getVideoTracks()[0];
      const sender = peerRef.current.getSenders().find(s => s.track?.kind === 'video');
      if (sender) sender.replaceTrack(videoTrack);
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      setIsScreenSharing(false);
    } else {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];
        const sender = peerRef.current.getSenders().find(s => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(screenTrack);
        if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
        screenTrack.onended = () => toggleScreenShare();
        setIsScreenSharing(true);
      } catch {}
    }
  };

  return (
    <div style={vS.container}>
      {callState === 'error' && (
        <div style={vS.errorBanner}>⚠️ {errorMsg}</div>
      )}
      <div style={vS.videoArea}>
        {/* Remote (big) */}
        <div style={vS.remoteBox}>
          <video ref={remoteVideoRef} autoPlay playsInline style={vS.remoteVideo} />
          {callState !== 'connected' && (
            <div style={vS.remoteOverlay}>
              {callState === 'idle' && (
                <div style={{ textAlign: 'center' }}>
                  <div style={vS.waitIcon}>🎥</div>
                  <p style={vS.waitText}>Click "Join Call" to start video</p>
                  <p style={vS.waitSub}>Both users must click Join Call</p>
                </div>
              )}
              {(callState === 'connecting') && (
                <div style={{ textAlign: 'center' }}>
                  <div style={vS.pulsingDot} />
                  <p style={vS.waitText}>Connecting to {remoteUserName || 'other person'}...</p>
                  <p style={vS.waitSub}>Make sure the other tab also clicked Join Call</p>
                </div>
              )}
            </div>
          )}
          {remoteUserName && callState === 'connected' && (
            <div style={vS.remoteNameTag}>{remoteUserName}</div>
          )}
        </div>
        {/* Local (PiP) */}
        {(callState === 'connecting' || callState === 'connected') && (
          <div style={vS.localBox}>
            <video ref={localVideoRef} autoPlay playsInline muted style={vS.localVideo} />
            <div style={vS.localNameTag}>You ({userName})</div>
          </div>
        )}
      </div>
      {/* Controls */}
      <div style={vS.controls}>
        {callState === 'idle' && (
          <button style={vS.joinBtn} onClick={joinCall}>🎥 Join Call</button>
        )}
        {(callState === 'connecting' || callState === 'connected') && (
          <>
            <button style={{ ...vS.ctrlBtn, background: isMuted ? '#ef4444' : '#1e1e3a' }} onClick={toggleMute}>
              {isMuted ? '🔇' : '🎙️'}
            </button>
            <button style={{ ...vS.ctrlBtn, background: isCamOff ? '#ef4444' : '#1e1e3a' }} onClick={toggleCamera}>
              {isCamOff ? '📵' : '📷'}
            </button>
            <button style={{ ...vS.ctrlBtn, background: isScreenSharing ? '#6366f1' : '#1e1e3a' }} onClick={toggleScreenShare}>
              🖥️
            </button>
            <button style={vS.leaveBtn} onClick={leaveCall}>📵 Leave Call</button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Code Editor ──────────────────────────────────────────────────
const PISTON_LANGUAGES = {
  Python:     { language: 'python',     version: '3.10.0' },
  JavaScript: { language: 'javascript', version: '18.15.0' },
  Java:       { language: 'java',       version: '15.0.2' },
  'C++':      { language: 'c++',        version: '10.2.0' },
  'HTML/CSS': { language: 'python',     version: '3.10.0' }, // no execution for HTML
  SQL:        { language: 'python',     version: '3.10.0' }, // no execution for SQL
};

const CODE_STARTERS = {
  Python:     '# Python\n\ndef main():\n    print("Hello, World!")\n\nmain()\n',
  JavaScript: '// JavaScript\n\nfunction main() {\n    console.log("Hello, World!");\n}\n\nmain();\n',
  Java:       'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n',
  "C++":      '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}\n',
  "HTML/CSS": '<!DOCTYPE html>\n<html>\n<head>\n  <style>\n    body { font-family: sans-serif; }\n  </style>\n</head>\n<body>\n  <h1>Hello, World!</h1>\n</body>\n</html>\n',
  SQL:        'SELECT "Hello, World!" AS greeting;\n',
};

function CodeEditor() {
  const [language, setLanguage] = useState("Python");
  const [code, setCode]         = useState(CODE_STARTERS["Python"]);
  const [output, setOutput]     = useState("");
  const [running, setRunning]   = useState(false);
  const textareaRef = useRef(null);

  const changeLang = (lang) => {
    setLanguage(lang);
    setCode(CODE_STARTERS[lang]);
    setOutput("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = e.target.selectionStart;
      const end   = e.target.selectionEnd;
      const newCode = code.substring(0, start) + "    " + code.substring(end);
      setCode(newCode);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 4;
          textareaRef.current.selectionEnd   = start + 4;
        }
      }, 0);
    }
  };

  const runCode = async () => {
    if (language === "HTML/CSS") {
      setOutput("[HTML/CSS]\n\nHTML cannot be executed here.\nCopy the code and open in a browser.");
      return;
    }
    setRunning(true);
    setOutput("⏳ Running your code...");
    try {
      const { language: lang, version } = PISTON_LANGUAGES[language];
      const res = await fetch("https://emkc.org/api/v2/piston/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: lang,
          version,
          files: [{ filename: "main", content: code }],
          stdin: "",
          args: [],
          compile_timeout: 10000,
          run_timeout: 5000,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const stdout   = data.run?.stdout || "";
      const stderr   = data.run?.stderr || "";
      const exitCode = data.run?.code ?? "?";
      let result = "";
      if (stdout) result += stdout;
      if (stderr) result += (result ? "\n" : "") + "[stderr]\n" + stderr;
      if (!stdout && !stderr) result = "(no output)";
      result += `\n\n── Exit code: ${exitCode} ──`;
      setOutput(result);
    } catch (err) {
      console.error("Piston error:", err);
      setOutput("❌ Could not connect to code runner (emkc.org).\n\nFix: Open https://emkc.org/api/v2/piston/runtimes in your browser.\nIf it loads, refresh this page and try again.\nIf blocked, use a VPN or mobile hotspot.");
    } finally {
      setRunning(false);
    }
  };

  const lineCount = code.split("\n").length;

  return (
    <div style={cS.container}>
      <div style={cS.toolbar}>
        <select
          style={cS.select}
          value={language}
          onChange={e => changeLang(e.target.value)}
        >
          {Object.keys(CODE_STARTERS).map(l => <option key={l}>{l}</option>)}
        </select>
        <div style={{ display: "flex", gap: 8 }}>
          <button style={cS.btn} onClick={() => navigator.clipboard.writeText(code)}>📋 Copy</button>
          <button style={cS.btn} onClick={() => { setCode(CODE_STARTERS[language]); setOutput(""); }}>🔄 Reset</button>
          <button
            style={{ ...cS.runBtn, opacity: running ? 0.6 : 1, cursor: running ? "not-allowed" : "pointer" }}
            onClick={runCode}
            disabled={running}
          >
            {running ? "⏳ Running..." : "▶ Run"}
          </button>
        </div>
      </div>

      <div style={cS.body}>
        {/* Editor */}
        <div style={cS.editorPane}>
          <div style={cS.paneHdr}>📝 {language}</div>
          <div style={{ display: "flex", flex: 1, overflow: "hidden", position: "relative" }}>
            {/* Line numbers */}
            <div style={cS.lineNums}>
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i} style={{ height: 21, lineHeight: "21px" }}>{i + 1}</div>
              ))}
            </div>
            {/* Textarea */}
            <textarea
              ref={textareaRef}
              style={cS.textarea}
              value={code}
              onChange={e => setCode(e.target.value)}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
            />
          </div>
        </div>

        {/* Output */}
        <div style={cS.outputPane}>
          <div style={cS.paneHdr}>💡 Output {running && <span style={{ color: "#f59e0b" }}>● running</span>}</div>
          <pre style={cS.output}>
            {output || "▶ Click Run to execute your code"}
          </pre>
        </div>
      </div>
    </div>
  );
}

// ─── Whiteboard ───────────────────────────────────────────────────
const COLORS = ["#ffffff","#6366f1","#22c55e","#ef4444","#f59e0b","#ec4899","#06b6d4","#000000"];

function Whiteboard({ isVisible }) {
  const canvasRef    = useRef(null);
  const containerRef = useRef(null);
  const initializedRef = useRef(false);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor]     = useState("#ffffff");
  const [size, setSize]       = useState(4);
  const [tool, setTool]       = useState("pen");
  const lastPos = useRef(null);

  const initCanvas = () => {
    const canvas    = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    if (container.clientWidth === 0 || container.clientHeight === 0) return;
    canvas.width  = container.clientWidth;
    canvas.height = container.clientHeight;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    initializedRef.current = true;
  };

  // Initialize when first made visible
  useEffect(() => {
    if (isVisible && !initializedRef.current) {
      // Small delay so the container is rendered and has size
      setTimeout(initCanvas, 50);
    }
  }, [isVisible]);

  // Handle window resize
  useEffect(() => {
    const resize = () => {
      const canvas    = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container || !initializedRef.current) return;
      const imgData = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
      canvas.width  = container.clientWidth;
      canvas.height = container.clientHeight;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#111827";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.putImageData(imgData, 0, 0);
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const touch = e.touches?.[0];
    return {
      x: (touch?.clientX ?? e.clientX) - rect.left,
      y: (touch?.clientY ?? e.clientY) - rect.top,
    };
  };

  const startDraw = (e) => {
    e.preventDefault();
    setDrawing(true);
    lastPos.current = getPos(e);
  };

  const draw = (e) => {
    e.preventDefault();
    if (!drawing) return;
    const ctx = canvasRef.current.getContext("2d");
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = tool === "eraser" ? "#111827" : color;
    ctx.lineWidth   = tool === "eraser" ? size * 4 : size;
    ctx.lineCap     = "round";
    ctx.lineJoin    = "round";
    ctx.stroke();
    lastPos.current = pos;
  };

  const stopDraw = () => { setDrawing(false); lastPos.current = null; };

  const clearBoard = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const saveBoard = () => {
    const link = document.createElement("a");
    link.download = "whiteboard.png";
    link.href = canvasRef.current.toDataURL();
    link.click();
  };

  return (
    <div style={wS.container}>
      {/* Toolbar */}
      <div style={wS.toolbar}>
        <div style={wS.grp}>
          {["pen", "eraser"].map(t => (
            <button key={t} onClick={() => setTool(t)} style={{
              ...wS.toolBtn,
              backgroundColor: tool === t ? "#6366f1" : "#1a1a2e",
              color: tool === t ? "#fff" : "#888",
            }}>
              {t === "pen" ? "✏️ Pen" : "🧹 Eraser"}
            </button>
          ))}
        </div>
        <div style={wS.grp}>
          {COLORS.map(c => (
            <div key={c} onClick={() => { setColor(c); setTool("pen"); }} style={{
              width: 22, height: 22, borderRadius: "50%",
              backgroundColor: c, cursor: "pointer",
              border: color === c && tool === "pen" ? "3px solid #fff" : "2px solid #444",
              transform: color === c ? "scale(1.3)" : "scale(1)",
              transition: "transform 0.15s",
            }} />
          ))}
        </div>
        <div style={wS.grp}>
          {[2, 5, 10, 18].map(sz => (
            <div key={sz} onClick={() => setSize(sz)} style={{
              width: 34, height: 34, backgroundColor: "#1a1a2e",
              border: size === sz ? "2px solid #6366f1" : "2px solid #333",
              borderRadius: 6, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <div style={{
                width: Math.min(sz * 1.8, 22), height: Math.min(sz * 1.8, 22),
                borderRadius: "50%", backgroundColor: color,
              }} />
            </div>
          ))}
        </div>
        <div style={wS.grp}>
          <button style={wS.actionBtn} onClick={clearBoard}>🗑️ Clear</button>
          <button style={wS.actionBtn} onClick={saveBoard}>💾 Save PNG</button>
        </div>
      </div>

      {/* Canvas container */}
      <div ref={containerRef} style={{ flex: 1, position: "relative", overflow: "hidden" }}>
        <canvas
          ref={canvasRef}
          style={{
            position: "absolute", top: 0, left: 0,
            cursor: tool === "eraser" ? "cell" : "crosshair",
            touchAction: "none",
          }}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={stopDraw}
          onMouseLeave={stopDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={stopDraw}
        />
      </div>
    </div>
  );
}

// ─── Main SessionWorkspace ────────────────────────────────────────
export default function SessionWorkspace() {
  const { sessionId } = useParams();
  const { user }      = useAuth();
  const navigate      = useNavigate();

  const [session,    setSession]    = useState(null);
  const [messages,   setMessages]   = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);
  const [connected,  setConnected]  = useState(false);
  const [ending,     setEnding]     = useState(false);
  const [activeTab,  setActiveTab]  = useState('video');

  const socketRef     = useRef(null);
  const messagesEndRef = useRef(null);
  const miniEndRef    = useRef(null);
  const transcriptRef = useRef('');

  useEffect(() => {
    fetchSession();
    setupSocket();
    return () => { if (socketRef.current) socketRef.current.disconnect(); };
  }, []);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => { miniEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const fetchSession = async () => {
    try {
      const res = await API.get('/sessions/my-sessions');
      const found = res.data.sessions.find(s => s._id === sessionId);
      if (!found) setError('Session not found.');
      else if (found.status !== 'active') setError(`Session not active (status: ${found.status}).`);
      else setSession(found);
    } catch { setError('Failed to load session.'); }
    finally { setLoading(false); }
  };

  const setupSocket = () => {
    const socket = io('http://localhost:5000', { transports: ['websocket'] });
    socketRef.current = socket;
    socket.on('connect',    () => { setConnected(true);  socket.emit('join_session', sessionId); });
    socket.on('disconnect', () => setConnected(false));
    socket.on('user_joined', (data) => setMessages(prev => [...prev, { system: true, message: data.message, timestamp: new Date().toISOString() }]));
    socket.on('receive_message', (data) => {
      setMessages(prev => [...prev, data]);
      transcriptRef.current += `\n${data.senderName}: ${data.message}`;
    });
  };

  const sendMessage = () => {
    if (!newMessage.trim() || !socketRef.current) return;
    socketRef.current.emit('send_message', { sessionId, message: newMessage.trim(), senderName: user.name });
    setNewMessage('');
  };

  const handleEndSession = async () => {
    if (ending || !window.confirm('End session? A quiz will be generated for the learner.')) return;
    setEnding(true);
    try {
      await API.patch(`/sessions/end/${sessionId}`, { transcript: transcriptRef.current });
      alert('✅ Session ended! Redirecting...');
      navigate('/my-sessions');
    } catch (err) {
      alert(err.response?.data?.message || 'Error ending session');
      setEnding(false);
    }
  };

  const currentUserId = String(user?._id || user?.id || '');
  const isMentor = !!(session && currentUserId && String(session?.mentor?._id) === currentUserId);

  if (loading) return (
    <div style={s.center}>
      <div style={s.spinner} />
      <p style={{ color: '#666', marginTop: 16 }}>Loading session...</p>
    </div>
  );

  if (error) return (
    <div style={s.center}>
      <div style={s.errCard}>
        <h2 style={{ color: '#ef4444', margin: '0 0 12px' }}>⚠️ Error</h2>
        <p style={{ color: '#888', margin: '0 0 20px' }}>{error}</p>
        <button style={s.backBtn} onClick={() => navigate('/my-sessions')}>← Back to My Sessions</button>
      </div>
    </div>
  );

  return (
    <div style={s.root}>
      {/* Header */}
      <div style={s.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 22 }}>⚡</span>
          <div>
            <div style={s.title}>{session.skill} Session</div>
            <div style={s.subtitle}>
              <span style={{ color: '#a5b4fc' }}>{session.mentor?.name}</span>
              <span style={{ color: '#444', margin: '0 6px' }}>→</span>
              <span style={{ color: '#a5b4fc' }}>{session.learner?.name}</span>
              <span style={isMentor ? s.mentorBadge : s.learnerBadge}>
                {isMentor ? '🎓 Mentor' : '📖 Learner'}
              </span>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: connected ? '#22c55e' : '#ef4444', display: 'inline-block' }} />
            <span style={{ color: connected ? '#22c55e' : '#ef4444', fontSize: 12 }}>{connected ? 'Live' : 'Reconnecting'}</span>
          </div>
          <div style={s.tokenChip}>🪙 {session.tokenAmount}</div>
          {isMentor && (
            <button style={{ ...s.endBtn, opacity: ending ? 0.6 : 1 }} onClick={handleEndSession} disabled={ending}>
              {ending ? '⏳ Ending...' : '🔴 End Session'}
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div style={s.body}>
        {/* Main content */}
        <div style={s.main}>
          <div style={s.tabs}>
            {TABS.map(t => (
              <button key={t.id} style={{ ...s.tab, ...(activeTab === t.id ? s.tabActive : {}) }} onClick={() => setActiveTab(t.id)}>
                <span>{t.icon}</span><span style={{ fontSize: 12, fontWeight: 600 }}>{t.label}</span>
              </button>
            ))}
          </div>

          <div style={s.panel}>
            {/* Always mounted, hidden via CSS so video call persists across tab switches */}
            <div style={{ display: activeTab === 'video' ? 'block' : 'none', height: '100%' }}>
              <VideoCall socketRef={socketRef} sessionId={sessionId} userName={user?.name || 'User'} />
            </div>
            <div style={{ display: activeTab === 'code' ? 'block' : 'none', height: '100%' }}>
              <CodeEditor />
            </div>
            <div style={{ display: activeTab === 'whiteboard' ? 'block' : 'none', height: '100%' }}>
              <Whiteboard isVisible={activeTab === 'whiteboard'} />
            </div>
            {activeTab === 'chat' && (
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {messages.length === 0 && <div style={{ color: '#555', textAlign: 'center', marginTop: 60 }}>No messages yet. Say hello! 👋</div>}
                  {messages.map((msg, i) => (
                    <div key={i} style={msg.system ? s.sysMsg : msg.senderName === user.name ? s.myMsg : s.theirMsg}>
                      {!msg.system && <span style={s.sender}>{msg.senderName}</span>}
                      <p style={{ margin: 0, fontSize: 14 }}>{msg.message}</p>
                      <span style={s.ts}>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div style={s.sidebar}>
          {/* Mini chat */}
          <div style={s.chatBox}>
            <div style={s.cardTitle}>💬 CHAT</div>
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10, maxHeight: 180 }}>
              {messages.length === 0 && <div style={{ color: '#444', fontSize: 12, textAlign: 'center', padding: '16px 0' }}>No messages yet</div>}
              {messages.slice(-15).map((msg, i) => (
                <div key={i} style={msg.system ? s.sysMsg : msg.senderName === user.name ? { ...s.myMsg, fontSize: 12 } : { ...s.theirMsg, fontSize: 12 }}>
                  {!msg.system && <span style={{ ...s.sender, fontSize: 10 }}>{msg.senderName}</span>}
                  <p style={{ margin: 0, fontSize: 12 }}>{msg.message}</p>
                </div>
              ))}
              <div ref={miniEndRef} />
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input style={s.input} placeholder="Message..." value={newMessage}
                onChange={e => setNewMessage(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendMessage()} />
              <button style={{ ...s.sendBtn, opacity: !newMessage.trim() ? 0.5 : 1 }} onClick={sendMessage} disabled={!newMessage.trim()}>➤</button>
            </div>
          </div>

          {/* Session info */}
          <div style={s.card}>
            <div style={s.cardTitle}>📋 SESSION</div>
            {[['Skill', session.skill], ['Tokens', `🪙 ${session.tokenAmount}`], ['Status', '● active'], ['Role', isMentor ? '🎓 Mentor' : '📖 Learner']].map(([k, v]) => (
              <div key={k} style={s.infoRow}>
                <span style={{ color: '#555', fontSize: 12 }}>{k}</span>
                <span style={{ fontSize: 13, color: k === 'Status' ? '#22c55e' : k === 'Role' ? '#a5b4fc' : '#ccc' }}>{v}</span>
              </div>
            ))}
          </div>

          {/* Notes */}
          <div style={s.card}>
            <div style={s.cardTitle}>📝 NOTES <span style={{ color: '#333', fontSize: 10 }}>(personal)</span></div>
            <textarea style={s.notes} placeholder="Take notes..." rows={5} />
          </div>

          {/* Rules */}
          <div style={{ ...s.card, borderColor: '#1a1a35' }}>
            <div style={s.cardTitle}>⚠️ RULES</div>
            {['Min 30 minutes', 'Stay active', 'Quiz after session', '80%+ to pass', 'Only mentor ends session'].map(r => (
              <div key={r} style={{ color: '#555', fontSize: 12, padding: '2px 0' }}>• {r}</div>
            ))}
          </div>

          {!isMentor && <div style={s.waitCard}>⏳ Waiting for mentor to end session</div>}
        </div>
      </div>
    </div>
  );
}

// ─── Video Styles ─────────────────────────────────────────────────
const vS = {
  container:    { height: '100%', display: 'flex', flexDirection: 'column', backgroundColor: '#080814' },
  errorBanner:  { backgroundColor: '#2d0a0a', color: '#ef4444', padding: '8px 16px', fontSize: 13, textAlign: 'center' },
  videoArea:    { flex: 1, position: 'relative', backgroundColor: '#050510', overflow: 'hidden' },
  remoteBox:    { width: '100%', height: '100%', position: 'relative' },
  remoteVideo:  { width: '100%', height: '100%', objectFit: 'cover', backgroundColor: '#050510' },
  remoteOverlay:{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#080814' },
  waitIcon:     { fontSize: 64, marginBottom: 16 },
  waitText:     { color: '#a5b4fc', fontSize: 18, fontWeight: 600, margin: '0 0 8px' },
  waitSub:      { color: '#555', fontSize: 14, margin: 0 },
  pulsingDot:   { width: 20, height: 20, borderRadius: '50%', backgroundColor: '#6366f1', margin: '0 auto 16px', animation: 'pulse 1.5s infinite' },
  remoteNameTag:{ position: 'absolute', bottom: 12, left: 12, backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff', padding: '4px 10px', borderRadius: 20, fontSize: 13 },
  localBox:     { position: 'absolute', bottom: 16, right: 16, width: 160, height: 120, borderRadius: 12, overflow: 'hidden', border: '2px solid #6366f1', boxShadow: '0 4px 20px rgba(0,0,0,0.5)' },
  localVideo:   { width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' },
  localNameTag: { position: 'absolute', bottom: 4, left: 0, right: 0, textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 10, padding: '2px 0' },
  controls:     { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '12px', backgroundColor: '#0d0d20', borderTop: '1px solid #1a1a35' },
  joinBtn:      { padding: '10px 28px', backgroundColor: '#22c55e', color: '#000', border: 'none', borderRadius: 24, cursor: 'pointer', fontWeight: 700, fontSize: 15 },
  leaveBtn:     { padding: '10px 20px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: 24, cursor: 'pointer', fontWeight: 700, fontSize: 14 },
  ctrlBtn:      { width: 44, height: 44, borderRadius: '50%', border: '1px solid #333', cursor: 'pointer', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', transition: 'background 0.2s' },
};

// ─── Code Editor Styles ───────────────────────────────────────────
const cS = {
  container:  { height: "100%", display: "flex", flexDirection: "column", backgroundColor: "#080814" },
  toolbar:    { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 16px", backgroundColor: "#0d0d20", borderBottom: "1px solid #1a1a35", flexShrink: 0 },
  select:     { padding: "6px 10px", backgroundColor: "#111127", color: "#a5b4fc", border: "1px solid #2a2a4a", borderRadius: 6, fontSize: 13, cursor: "pointer" },
  btn:        { padding: "6px 12px", backgroundColor: "#111127", color: "#aaa", border: "1px solid #2a2a4a", borderRadius: 6, cursor: "pointer", fontSize: 12 },
  runBtn:     { padding: "6px 20px", backgroundColor: "#22c55e", color: "#000", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700 },
  body:       { flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", overflow: "hidden" },
  editorPane: { display: "flex", flexDirection: "column", borderRight: "1px solid #1a1a35", overflow: "hidden" },
  outputPane: { display: "flex", flexDirection: "column", overflow: "hidden" },
  paneHdr:    { padding: "5px 14px", backgroundColor: "#0d0d20", color: "#555", fontSize: 11, borderBottom: "1px solid #1a1a35", flexShrink: 0, display: "flex", gap: 8, alignItems: "center" },
  lineNums:   { backgroundColor: "#0c0c1c", padding: "12px 6px 12px 8px", color: "#3a3a5a", fontSize: 13, lineHeight: "21px", textAlign: "right", minWidth: 40, userSelect: "none", overflowY: "hidden", flexShrink: 0 },
  textarea:   { flex: 1, padding: "12px 12px", backgroundColor: "#080814", color: "#e2e8f0", border: "none", outline: "none", fontSize: 13, lineHeight: "21px", fontFamily: "'Fira Code', 'Courier New', monospace", resize: "none", overflowY: "auto", tabSize: 4 },
  output:     { flex: 1, padding: 16, backgroundColor: "#04040d", color: "#22c55e", fontSize: 13, fontFamily: "monospace", overflowY: "auto", margin: 0, lineHeight: 1.7, whiteSpace: "pre-wrap" },
};

// ─── Whiteboard Styles ────────────────────────────────────────────
const wS = {
  container: { height: "100%", display: "flex", flexDirection: "column" },
  toolbar:   { display: "flex", alignItems: "center", gap: 14, padding: "8px 16px", backgroundColor: "#0d0d20", borderBottom: "1px solid #1a1a35", flexShrink: 0, flexWrap: "wrap" },
  grp:       { display: "flex", alignItems: "center", gap: 8 },
  toolBtn:   { padding: "6px 14px", border: "1px solid #333", borderRadius: 6, cursor: "pointer", fontSize: 12 },
  actionBtn: { padding: "6px 12px", backgroundColor: "#111127", color: "#888", border: "1px solid #2a2a4a", borderRadius: 6, cursor: "pointer", fontSize: 12 },
};

// ─── Main Layout Styles ───────────────────────────────────────────
const s = {
  root:        { height: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#080814', color: '#fff', fontFamily: 'system-ui, sans-serif', overflow: 'hidden' },
  center:      { height: '100vh', backgroundColor: '#080814', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' },
  spinner:     { width: 36, height: 36, border: '3px solid #1a1a2e', borderTop: '3px solid #6366f1', borderRadius: '50%' },
  errCard:     { backgroundColor: '#111127', padding: 32, borderRadius: 16, border: '1px solid #ef4444', textAlign: 'center', maxWidth: 380 },
  backBtn:     { padding: '10px 20px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' },
  header:      { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 20px', backgroundColor: '#0d0d20', borderBottom: '1px solid #1a1a35', flexShrink: 0 },
  title:       { fontSize: 17, fontWeight: 700, color: '#a5b4fc' },
  subtitle:    { fontSize: 13, color: '#666', marginTop: 2 },
  mentorBadge: { marginLeft: 10, padding: '2px 8px', backgroundColor: '#0d2e0d', color: '#22c55e', borderRadius: 20, fontSize: 11 },
  learnerBadge:{ marginLeft: 10, padding: '2px 8px', backgroundColor: '#12123a', color: '#818cf8', borderRadius: 20, fontSize: 11 },
  tokenChip:   { padding: '4px 10px', backgroundColor: '#111127', borderRadius: 20, fontSize: 13, border: '1px solid #2a2a4a' },
  endBtn:      { padding: '8px 16px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 13 },
  body:        { flex: 1, display: 'flex', overflow: 'hidden' },
  main:        { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  tabs:        { display: 'flex', backgroundColor: '#0d0d20', borderBottom: '1px solid #1a1a35', flexShrink: 0 },
  tab:         { display: 'flex', alignItems: 'center', gap: 6, padding: '10px 22px', background: 'none', border: 'none', borderBottom: '2px solid transparent', color: '#555', cursor: 'pointer', fontSize: 13, transition: 'all 0.2s' },
  tabActive:   { color: '#a5b4fc', borderBottomColor: '#6366f1', backgroundColor: '#12122a' },
  panel:       { flex: 1, overflow: 'hidden' },
  sidebar:     { width: 270, backgroundColor: '#0c0c1c', borderLeft: '1px solid #1a1a35', display: 'flex', flexDirection: 'column', padding: 12, gap: 10, overflowY: 'auto' },
  chatBox:     { backgroundColor: '#111127', borderRadius: 10, border: '1px solid #1e1e3a', padding: 12, display: 'flex', flexDirection: 'column' },
  card:        { backgroundColor: '#111127', borderRadius: 10, border: '1px solid #1e1e3a', padding: 12 },
  cardTitle:   { fontSize: 11, fontWeight: 700, color: '#6366f1', marginBottom: 10, letterSpacing: 0.5 },
  infoRow:     { display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #1a1a2e' },
  input:       { flex: 1, padding: '8px 10px', borderRadius: 7, border: '1px solid #2a2a4a', backgroundColor: '#080814', color: '#fff', fontSize: 13, outline: 'none' },
  sendBtn:     { padding: '8px 12px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 7, cursor: 'pointer', fontWeight: 700 },
  notes:       { width: '100%', backgroundColor: '#080814', border: '1px solid #2a2a4a', borderRadius: 7, color: '#fff', padding: 8, fontSize: 13, resize: 'none', boxSizing: 'border-box', outline: 'none' },
  waitCard:    { backgroundColor: '#1a1500', border: '1px solid #f59e0b', borderRadius: 10, padding: 12, color: '#f59e0b', fontSize: 13, textAlign: 'center' },
  sysMsg:      { textAlign: 'center', color: '#555', fontSize: 11, padding: '3px 8px', backgroundColor: '#111127', borderRadius: 4, alignSelf: 'center' },
  myMsg:       { alignSelf: 'flex-end', backgroundColor: '#3730a3', padding: '8px 12px', borderRadius: '12px 12px 0 12px', maxWidth: '75%' },
  theirMsg:    { alignSelf: 'flex-start', backgroundColor: '#111127', padding: '8px 12px', borderRadius: '12px 12px 12px 0', maxWidth: '75%', border: '1px solid #1e1e3a' },
  sender:      { fontSize: 10, color: '#666', display: 'block', marginBottom: 3 },
  ts:          { fontSize: 9, color: '#444', display: 'block', marginTop: 3 },
};