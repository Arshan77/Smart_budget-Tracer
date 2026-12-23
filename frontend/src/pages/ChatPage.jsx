import { useEffect, useRef, useState, useCallback } from 'react';
import { Plus, Trash2, Send, Bot, User, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react';
import { api, streamChat } from '../lib/api';
import { Tile, useToast } from '../components/ui';

const WELCOME = { role: 'model', text: "Hello! I'm your private finance assistant. I can see your real balances, budgets and savings goals — ask me anything about them.", id: 'welcome' };

const ChatPage = () => {
  const toast = useToast();
  const [sessions, setSessions] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState(null);
  const [error, setError] = useState('');
  const endRef = useRef(null);
  const activeIdRef = useRef(null);
  activeIdRef.current = activeId;

  const load = useCallback(async (selectId) => {
    try {
      const d = await api.get('/chat/sessions');
      let list = d.sessions;
      if (list.length === 0) {
        const created = await api.post('/chat/sessions', { title: 'New chat' });
        list = [created.session];
      }
      setSessions(list);
      setActiveId(selectId || (s => (s && list.some((x) => x.id === s) ? s : list[0].id)));
      setError('');
    } catch (e) { setError(e.message); setSessions([]); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [streamText, sessions, activeId]);

  const active = (sessions || []).find((s) => s.id === activeId) || null;
  const messages = active?.messages?.length ? active.messages : [WELCOME];

  const newChat = async () => {
    try {
      const { session } = await api.post('/chat/sessions', { title: 'New chat' });
      setSessions((p) => [{ ...session, messages: [] }, ...(p || [])]);
      setActiveId(session.id);
    } catch (e) { toast.error(e.message); }
  };

  const removeSession = async (e, id) => {
    e.stopPropagation();
    try {
      await api.del(`/chat/sessions/${id}`);
      setSessions((prev) => {
        const list = prev.filter((s) => s.id !== id);
        if (list.length === 0) { newChat(); return list; }
        if (activeIdRef.current === id) setActiveId(list[0].id);
        return list;
      });
    } catch (err) { toast.error(err.message); }
  };

  const send = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || streaming || !active) return;
    setInput('');
    setError('');
    setStreaming(true);
    setStreamText('');
    const sid = active.id;
    const stamp = Date.now();
    // optimistic: add user message locally
    setSessions((prev) => prev.map((s) => (s.id === sid ? {
      ...s,
      title: s.title === 'New chat' ? text.split(/\s+/).slice(0, 4).join(' ').slice(0, 50) : s.title,
      messages: [...s.messages, { id: `u${stamp}`, role: 'user', text }],
    } : s)));
    try {
      const finalText = await streamChat(sid, text, {
        onDelta: (full) => setStreamText(full),
        onError: (msg) => { toast.error(msg); },
      });
      if (finalText?.trim()) {
        setSessions((prev) => prev.map((s) => (s.id === sid ? { ...s, messages: [...s.messages, { id: `m${stamp}`, role: 'model', text: finalText }] } : s)));
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setStreaming(false);
      setStreamText(null);
    }
  };

  if (!sessions) return <div style={{ display: 'grid', gap: 12 }}><div className="skeleton" style={{ height: 60, width: '40%' }} /><div className="skeleton" style={{ height: 480, borderRadius: 24 }} /></div>;

  return (
    <div>
      <div className="top">
        <div><div className="kicker">Private by design</div><h1>AI Assistant</h1><p>Connected to your real ledger. The API key lives on the server — never in your browser.</p></div>
        <div className="top-actions"><span className="pill pill-green"><ShieldCheck size={14} />Server-side key</span></div>
      </div>
      {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

      <div className="chat-shell">
        <div className="card chat-side">
          <button className="btn btn-amber btn-block" style={{ marginBottom: 8 }} onClick={newChat}><Plus size={16} />New chat</button>
          <div className="sec" style={{ fontFamily: 'var(--mono)', fontSize: 9.5, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-2)', fontWeight: 700, padding: '8px 6px 2px' }}>Recent chats</div>
          <div className="list">
            {sessions.map((s) => (
              <button key={s.id} className={`sess ${s.id === activeId ? 'on' : ''}`} onClick={() => setActiveId(s.id)}>
                <MessageSquare size={15} /><span>{s.title}</span>
                <Trash2 size={14} style={{ opacity: .6 }} onClick={(e) => removeSession(e, s.id)} aria-label={`Delete chat ${s.title}`} />
              </button>
            ))}
          </div>
        </div>

        <div className="card chat-main">
          <div className="chat-top">
            <Tile tone="leaf" size={38}><Bot size={19} /></Tile>
            <div><b>{active?.title || 'Assistant'}</b><small>Online · knows your budgets &amp; goals</small></div>
            <div className="spacer" />
            <span className="pill pill-green">Private</span>
          </div>
          <div className="msgs" aria-live="polite">
            {messages.map((m) => (
              <div key={m.id || m.text?.slice(0, 24)} className={`msg ${m.role === 'user' ? 'me' : 'bot'}`}>
                <div className="who">{m.role === 'user' ? <><User size={11} />You</> : <><Bot size={11} />Assistant</>}</div>
                {m.text}
              </div>
            ))}
            {streaming && (
              <div className="msg bot">
                <div className="who"><Bot size={11} />Assistant</div>
                {streamText ? streamText : <div className="typing-dots" aria-label="Thinking"><span /><span /><span /></div>}
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form className="chat-input" onSubmit={send}>
            <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your money..." style={{ flex: 1 }} maxLength={2000} disabled={streaming} aria-label="Chat message" />
            <button className="btn btn-amber" type="submit" disabled={streaming || !input.trim()}><Send size={16} />{streaming ? '…' : 'Send'}</button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
