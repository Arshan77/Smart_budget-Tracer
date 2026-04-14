import { useState, useRef, useEffect, useContext } from 'react';
import { BudgetContext } from '../context/BudgetContext';
import { MessageSquare, Send, Mic, MicOff, Settings, Volume2, VolumeX, Bot, Trash2, PlusCircle, MessageCircle } from 'lucide-react';

const ChatPage = () => {
  const { transactions, budgets, userProfile, savingsGoals = [] } = useContext(BudgetContext);
  
  // Base Defaults
  const defaultMessage = { 
    role: 'model', 
    text: "Hello! I am your personal Finance Assistant. I'm connected to your budget and transactions securely. How can I warmly assist you with your finances today?" 
  };
  
  // Data Structure: sessions = [{ id: '123', title: 'New Chat', date: 12345, messages: [{...}] }]
  const [sessions, setSessions] = useState(() => {
    const saved = localStorage.getItem('smartSaver_chat_sessions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.length > 0) return parsed;
      } catch(e) { console.error(e); }
    }
    return [{ id: Date.now().toString(), title: "Budget Discussion", date: Date.now(), messages: [defaultMessage] }];
  });
  
  const [activeSessionId, setActiveSessionId] = useState(() => {
    const saved = localStorage.getItem('smartSaver_active_session_id');
    return saved || (sessions[0] ? sessions[0].id : null);
  });

  // Current scope values
  const currentSession = sessions.find(s => s.id === activeSessionId) || sessions[0];
  const messages = currentSession ? currentSession.messages : [];

  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [voicesOption, setVoicesOption] = useState([]);
  
  // Configuration UI State
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('smartSaver_gemini_key') || '');
  const [modelName, setModelName] = useState(() => localStorage.getItem('smartSaver_gemini_model') || 'gemini-2.5-flash');
  
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  // Sync to local storage strictly on update
  useEffect(() => {
    localStorage.setItem('smartSaver_chat_sessions', JSON.stringify(sessions));
    if (activeSessionId) {
       localStorage.setItem('smartSaver_active_session_id', activeSessionId);
    }
  }, [sessions, activeSessionId]);

  // Load browser voices for Female selection
  useEffect(() => {
    const loadVoices = () => setVoicesOption(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  // Setup Speech Recognition (Continuous Mode)
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true; 
      recognitionRef.current.interimResults = true;
      
      recognitionRef.current.onresult = (event) => {
        let finalTranscriptChunk = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscriptChunk += event.results[i][0].transcript + ' ';
          }
        }
        if (finalTranscriptChunk) {
          setInput(prev => (prev + ' ' + finalTranscriptChunk).trim());
        }
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListen = () => {
    if (!recognitionRef.current) {
      alert("Your browser does not support Voice Recognition (Try Google Chrome)");
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      if (!apiKey) {
        alert("Please set your Gemini API key in the Settings first!");
        setShowSettings(true);
        return;
      }
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const speakText = (text) => {
    if (!voiceEnabled || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    
    const cleanText = text.replace(/\*/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Personality Tweaks: Make it sweeter, softer, and more polite
    utterance.pitch = 1.35; // Higher pitch
    utterance.rate = 0.95; // Slightly slower cadence
    
    if (voicesOption.length > 0) {
      const femaleVoice = voicesOption.find(v => 
        v.name.includes('Female') || v.name.includes('Zira') || 
        v.name.includes('Samantha') || v.name.includes('Victoria')
      );
      if (femaleVoice) {
        utterance.voice = femaleVoice;
      }
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const getFinanceContextStr = () => {
    let income = 0;
    let expense = 0;
    transactions.forEach(t => {
      if(t.type === 'income') income += t.amount;
      else expense += t.amount;
    });

    return `
    User Context: My name is ${userProfile?.name || 'User'}.
    Financial Snapshot:
    - Total Income: ₹${income}
    - Total Expenses: ₹${expense}
    - Current Balance: ₹${income - expense}
    
    Recent Transactions (last 10):
    ${transactions.slice(0, 10).map(t => `${t.type === 'income' ? '+' : '-'}₹${t.amount} on ${t.category} (${t.title})`).join('\n')}
    
    Budgets:
    ${Object.entries(budgets).map(([cat, limit]) => `${cat}: ₹${limit}`).join('\n')}
    
    Savings Goals:
    ${savingsGoals.map(g => `${g.emoji} ${g.title}: Saved ₹${g.currentSaved} out of Target ₹${g.targetAmount}`).join('\n')}

    CRITICAL BEHAVIOR INSTRUCTION: 
    Act as an incredibly warm, polite, sweet, and supportive human financial advisor. 
    Never be strict or rigid. Use a gentle and highly empathetic tone. Give financial amounts in Indian Rupees (₹).
    Keep formatting clean as plain text (no excessive markdown). Avoid long lists. Be conversational and comforting.
    `;
  };

  const setMessagesForCurrentSession = (updaterFn) => {
    setSessions(prev => prev.map(session => {
       if (session.id === activeSessionId) {
          return { ...session, messages: updaterFn(session.messages) };
       }
       return session;
    }));
  };

  const handleSend = async (messageOverride = null) => {
    if (!currentSession) return;
    const textToSend = messageOverride || input;
    if (!textToSend.trim()) return;

    if (!apiKey) {
      alert("Please set your Gemini API key in the Settings first.");
      setShowSettings(true);
      return;
    }

    // Dynamic Title Generation for new blank chats
    if (currentSession.messages.length <= 1) {
       setSessions(prev => prev.map(s => {
          if (s.id === activeSessionId) {
             const titleWord = textToSend.split(' ').slice(0, 3).join(' ') + "...";
             return { ...s, title: titleWord };
          }
          return s;
       }));
    }

    setMessagesForCurrentSession(prev => [...prev, { role: 'user', text: textToSend }]);
    setInput(''); 
    
    if (isListening) recognitionRef.current?.stop();

    setIsThinking(true);

    try {
      const systemPrompt = getFinanceContextStr();
      const prompt = `System Instructions Context: ${systemPrompt}\n\nUser Question: ${textToSend}`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:streamGenerateContent?key=${apiKey}&alt=sse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || "Failed to connect to API");
      }

      setIsThinking(false);

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let botText = "";
      let buffer = "";
      
      // Initialize an empty message bubble for the stream
      setMessagesForCurrentSession(prev => [...prev, { role: 'model', text: '' }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        
        const lines = buffer.split('\n');
        buffer = lines.pop(); // keep last incomplete line
        
        for (const line of lines) {
           if (line.trim().startsWith('data: ')) {
               const dataStr = line.replace('data: ', '').trim();
               if (!dataStr || dataStr === '[DONE]') continue;
               try {
                  const data = JSON.parse(dataStr);
                  if (data.candidates && data.candidates[0] && data.candidates[0].content) {
                     const textPart = data.candidates[0].content.parts[0].text;
                     if (textPart) {
                        botText += textPart;
                        // Target the very last message in the list
                        setMessagesForCurrentSession(prev => {
                           const newMsgs = [...prev];
                           newMsgs[newMsgs.length - 1].text = botText;
                           return newMsgs;
                        });
                     }
                  }
               } catch (e) {
                 // ignore malformed chunks during streaming
               }
           }
        }
      }
      speakText(botText); 

    } catch (error) {
      console.error(error);
      setIsThinking(false);
      setMessagesForCurrentSession(prev => [...prev, { role: 'model', text: `Error: ${error.message}` }]);
    }
  };

  const saveSettings = () => {
    localStorage.setItem('smartSaver_gemini_key', apiKey);
    localStorage.setItem('smartSaver_gemini_model', modelName);
    setShowSettings(false);
  };

  const createNewChat = () => {
    const newId = Date.now().toString();
    const newSession = {
       id: newId,
       title: "New Chat",
       date: Date.now(),
       messages: [defaultMessage]
    };
    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newId);
    window.speechSynthesis.cancel();
    setShowSettings(false);
  };

  const deleteSession = (idToDelete) => {
    setSessions(prev => {
       const filtered = prev.filter(s => s.id !== idToDelete);
       if (filtered.length === 0) {
          // If deleted last one, recreate default
          const newId = Date.now().toString();
          setActiveSessionId(newId);
          return [{ id: newId, title: "New Chat", date: Date.now(), messages: [defaultMessage] }];
       } else {
          // Keep active or switch to closest
          if (activeSessionId === idToDelete) {
             setActiveSessionId(filtered[0].id);
          }
          return filtered;
       }
    });
  };

  useEffect(() => {
    // Attempt scroll on message changes if not currently speaking to avoid jumpiness
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div style={{ display: 'flex', height: '100%', gap: '1rem', paddingBottom: '0.5rem' }}>

      {/* Left Sidebar: Session History */}
      <div className="glass-panel" style={{ width: '280px', display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1rem' }}>
        <button className="btn btn-primary" onClick={createNewChat} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', width: '100%', borderRadius: '12px' }}>
           <PlusCircle size={18} /> New Chat
        </button>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <h4 className="text-muted" style={{ fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '0.5rem', marginTop: '0.5rem' }}>Recent Chats</h4>
          
          {sessions.map(session => (
            <div 
               key={session.id}
               style={{ 
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '0.75rem', borderRadius: '12px',
                  background: activeSessionId === session.id ? 'var(--input-bg)' : 'transparent',
                  color: activeSessionId === session.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                  cursor: 'pointer', transition: 'all 0.2s'
               }}
               onClick={() => { setActiveSessionId(session.id); setShowSettings(false); }}
            >
               <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                  <MessageCircle size={16} />
                  <span style={{ fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {session.title}
                  </span>
               </div>
               
               {sessions.length >= 1 && (
                 <button 
                   onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
                   style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7 }}
                   title="Delete Chat"
                 >
                   <Trash2 size={16} />
                 </button>
               )}
            </div>
          ))}
        </div>
      </div>

      {/* Right Column: Main Chat Window */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        
        {/* Header toolbar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
          <h3 className="heading-md" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Bot color="var(--accent-primary)" size={28} /> {currentSession?.title || 'Assistant'}
          </h3>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button 
              title="Settings" 
              onClick={() => setShowSettings(!showSettings)} 
              className="btn btn-secondary"
              style={{ padding: '0.5rem' }}
            >
              <Settings size={20} color={showSettings ? 'var(--accent-primary)' : 'var(--text-secondary)'} />
            </button>
            <button 
              title="Toggle Voice Responses" 
              onClick={() => { window.speechSynthesis.cancel(); setVoiceEnabled(!voiceEnabled); }} 
              className="btn btn-secondary"
              style={{ padding: '0.5rem' }}
            >
              {voiceEnabled ? <Volume2 size={20} color="var(--accent-primary)" /> : <VolumeX size={20} color="var(--text-secondary)" />}
            </button>
          </div>
        </div>

        <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
          
          {showSettings ? (
            <div style={{ padding: '2rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto' }}>
              <h4 className="heading-md" style={{ margin: 0 }}>API Settings</h4>
              <p className="text-muted">To use the AI, generate a free API key from Google AI Studio and paste it below. It operates safely inside your browser locally.</p>
              <div className="input-group">
                <label className="input-label">Google Gemini API Key</label>
                <input 
                  type="password" 
                  value={apiKey} 
                  onChange={(e) => setApiKey(e.target.value)} 
                  className="input-field" 
                  placeholder="Enter AI Key..." 
                />
              </div>
              <div className="input-group">
                <label className="input-label">Gemini Model Version</label>
                <select 
                  value={modelName} 
                  onChange={(e) => setModelName(e.target.value)} 
                  className="input-field"
                  style={{ background: 'var(--bg-dark)' }}
                >
                  <option value="gemini-2.5-flash">Gemini 2.5 Flash (Newest)</option>
                  <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                  <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
                  <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
                  <option value="gemini-pro">Gemini Pro (Legacy)</option>
                </select>
              </div>
              <button className="btn btn-primary" onClick={saveSettings} style={{ alignSelf: 'flex-start' }}>Save Configuration</button>
            </div>
          ) : (
            <>
              {/* Message History Feed */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {messages?.map((m, i) => (
                  <div key={i} style={{
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    background: m.role === 'user' ? 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))' : 'var(--bg-dark)',
                    color: m.role === 'user' ? 'white' : 'var(--text-primary)',
                    padding: '1rem 1.5rem', borderRadius: '16px',
                    borderBottomRightRadius: m.role === 'user' ? '4px' : '16px',
                    borderBottomLeftRadius: m.role === 'user' ? '16px' : '4px',
                    maxWidth: '85%', fontSize: '1rem',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
                    lineHeight: '1.5'
                  }}>
                    {m.text}
                  </div>
                ))}
                {isThinking && (
                  <div style={{
                    alignSelf: 'flex-start',
                    background: 'var(--bg-dark)',
                    padding: '1rem 1.5rem', borderRadius: '16px',
                    borderBottomLeftRadius: '4px',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
                    display: 'inline-flex'
                  }}>
                    <div className="typing-dots">
                      <span></span><span></span><span></span>
                    </div>
                  </div>
                )}
                {isSpeaking && <div className="text-muted" style={{ fontSize: '0.9rem', fontStyle: 'italic', animation: 'fadeIn 1s infinite alternate' }}>Assistant is speaking softly...</div>}
                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input Field */}
              <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border-color)', display: 'flex', gap: '1rem', background: 'var(--bg-card)' }}>
                <button 
                  onClick={toggleListen}
                  className="btn"
                  style={{ 
                    padding: '1rem', 
                    borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: isListening ? 'rgba(239, 68, 68, 0.15)' : 'var(--input-bg)',
                    color: isListening ? 'var(--danger)' : 'var(--text-primary)',
                    border: '1px solid ' + (isListening ? 'var(--danger)' : 'var(--border-color)'),
                    boxShadow: isListening ? '0 0 15px rgba(239, 68, 68, 0.4)' : 'none',
                    transition: 'all 0.3s ease'
                  }}
                  title={isListening ? "Listening natively..." : "Click to toggle microphone"}
                >
                  {isListening ? <MicOff size={24} /> : <Mic size={24} />}
                </button>
                
                <input 
                  type="text" 
                  value={input} 
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  className="input-field" 
                  style={{ margin: 0, flex: 1, fontSize: '1.1rem' }} 
                  placeholder={isListening ? "Listening... hit Send when ready..." : "Message your assistant..."} 
                />
                
                <button onClick={() => handleSend()} className="btn btn-primary" style={{ padding: '0 1.5rem', borderRadius: '12px' }}>
                  <Send size={20} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
