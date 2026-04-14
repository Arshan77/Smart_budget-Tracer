import { useState, useRef, useEffect, useContext } from 'react';
import { BudgetContext } from '../context/BudgetContext';
import { MessageSquare, X, Send, Mic, MicOff, Settings, Volume2, VolumeX } from 'lucide-react';

const AIChatbot = () => {
  const { transactions, budgets, userProfile } = useContext(BudgetContext);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([{ role: 'model', text: "Hi! I am your AI Finance Assistant. I'm connected to your budget! Ask me anything." }]);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  
  // API Key state
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('smartSaver_gemini_key') || '');
  
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  // Setup Speech Recognition natively in browser
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      
      recognitionRef.current.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        handleSend(transcript); // auto send upon speech end
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, [apiKey]);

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
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const speakText = (text) => {
    if (!voiceEnabled || !window.speechSynthesis) return;
    
    // Stop any current speech string
    window.speechSynthesis.cancel();
    
    // Natively synth speech
    const utterance = new SpeechSynthesisUtterance(text);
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
    User background: My name is ${userProfile?.name || 'User'}.
    Current Finance Data:
    - Total Income: ₹${income}
    - Total Expenses: ₹${expense}
    - Current Balance: ₹${income - expense}
    
    Recent Transactions (last 10):
    ${transactions.slice(0, 10).map(t => `${t.type === 'income' ? '+' : '-'}₹${t.amount} on ${t.category} (${t.title})`).join('\n')}
    
    My strict budgets per category:
    ${Object.entries(budgets).map(([cat, limit]) => `${cat}: ₹${limit}`).join('\n')}
    
    Answer concisely and conversationally as a helpful AI assistant. Always give financial amounts in Indian Rupees (₹). Keep formatting clean as plain text (no excessive markdown). Avoid long lists.
    `;
  };

  const handleSend = async (messageOverride = null) => {
    const textToSend = messageOverride || input;
    if (!textToSend.trim()) return;

    if (!apiKey) {
      alert("Please set your Gemini API key in the Settings first.");
      setShowSettings(true);
      return;
    }

    // Add user message to chat UI
    const newMessages = [...messages, { role: 'user', text: textToSend }];
    setMessages(newMessages);
    setInput(''); // clear input box

    try {
      // Build Google Gemini API Context
      const systemPrompt = getFinanceContextStr();
      const prompt = `System Instructions Context: ${systemPrompt}\n\nUser Question: ${textToSend}`;

      // Call Google Gemini Flash via REST (No external NPM modules required)
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      });

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error.message);
      }

      const botText = data.candidates[0].content.parts[0].text;
      
      setMessages([...newMessages, { role: 'model', text: botText }]);
      speakText(botText); // speak it out loud

    } catch (error) {
      console.error(error);
      setMessages([...newMessages, { role: 'model', text: `Error: ${error.message}. Please check your API key.` }]);
    }
  };

  const saveSettings = () => {
    localStorage.setItem('smartSaver_gemini_key', apiKey);
    setShowSettings(false);
  };

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  return (
    <>
      {/* Floating Button triggers chat open */}
      {!isOpen && (
        <button 
          onClick={() => setIsOpen(true)}
          className="btn-primary"
          style={{
            position: 'fixed', bottom: '2rem', right: '2rem', 
            width: '60px', height: '60px', borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 20px rgba(139, 92, 246, 0.5)', zIndex: 9999
          }}
        >
          <MessageSquare size={28} />
        </button>
      )}

      {/* Chat Interface Panel */}
      {isOpen && (
        <div className="glass-panel" style={{
          position: 'fixed', bottom: '2rem', right: '2rem', 
          width: '350px', height: '500px', display: 'flex', flexDirection: 'column',
          zIndex: 9999, overflow: 'hidden', animation: 'fadeIn 0.2s ease-out',
          boxShadow: '0 10px 40px rgba(0,0,0,0.3)'
        }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: 'rgba(139, 92, 246, 0.2)', borderBottom: '1px solid var(--border-color)' }}>
            <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <MessageSquare size={18} /> Smart Assistant
            </h4>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button title="Settings" onClick={() => setShowSettings(!showSettings)} style={{ background: 'none', border: 'none', color: showSettings ? 'var(--accent-primary)' : 'var(--text-secondary)', cursor: 'pointer' }}><Settings size={18} /></button>
              <button title="Toggle Voice" onClick={() => { window.speechSynthesis.cancel(); setVoiceEnabled(!voiceEnabled); }} style={{ background: 'none', border: 'none', color: voiceEnabled ? 'var(--accent-primary)' : 'var(--text-secondary)', cursor: 'pointer' }}>
                {voiceEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </button>
              <button title="Close" onClick={() => setIsOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={18} /></button>
            </div>
          </div>

          {/* Settings Sub-menu overlay */}
          {showSettings ? (
            <div style={{ padding: '2rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto' }}>
               <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                 <Settings color="var(--accent-primary)" />
                 <h4 style={{ margin: 0 }}>API Settings</h4>
               </div>
              <p className="text-muted" style={{ fontSize: '0.85rem' }}>To use the AI, generate a free API key from Google AI Studio and paste it below. It is stored securely in your local browser storage.</p>
              <input 
                type="password" 
                value={apiKey} 
                onChange={(e) => setApiKey(e.target.value)} 
                className="input-field" 
                placeholder="Enter Gemini API Key..." 
              />
              <button className="btn btn-primary" onClick={saveSettings}>Save Key</button>
            </div>
          ) : (
            <>
              {/* Message Feed */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {messages.map((m, i) => (
                  <div key={i} style={{
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    background: m.role === 'user' ? 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))' : 'var(--bg-dark)',
                    color: m.role === 'user' ? 'white' : 'var(--text-primary)',
                    padding: '0.75rem 1rem', borderRadius: '16px',
                    borderBottomRightRadius: m.role === 'user' ? '4px' : '16px',
                    borderBottomLeftRadius: m.role === 'user' ? '16px' : '4px',
                    maxWidth: '85%', fontSize: '0.9rem',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
                    lineHeight: '1.4'
                  }}>
                    {m.text}
                  </div>
                ))}
                {isSpeaking && <div className="text-muted" style={{ fontSize: '0.8rem', fontStyle: 'italic', animation: 'fadeIn 1s infinite alternate' }}>Bot is speaking...</div>}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)', display: 'flex', gap: '0.5rem', background: 'var(--bg-card)' }}>
                <button 
                  onClick={toggleListen}
                  className="btn"
                  style={{ 
                    padding: '0.5rem', 
                    background: isListening ? 'rgba(239, 68, 68, 0.2)' : 'var(--input-bg)',
                    color: isListening ? 'var(--danger)' : 'var(--text-primary)',
                    border: '1px solid ' + (isListening ? 'var(--danger)' : 'var(--border-color)')
                  }}
                  title={isListening ? "Listening natively..." : "Click to give voice command"}
                >
                  {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                </button>
                <input 
                  type="text" 
                  value={input} 
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  className="input-field" 
                  style={{ margin: 0, flex: 1 }} 
                  placeholder="Ask about your budget..." 
                />
                <button onClick={() => handleSend()} className="btn btn-primary" style={{ padding: '0.5rem' }}>
                  <Send size={18} />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};

export default AIChatbot;
