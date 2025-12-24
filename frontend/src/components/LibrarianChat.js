import React, { useState } from 'react';
import { askLibrarianAgent } from '../api/openai';

export default function LibrarianChat() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    setError(null);
    const userMsg = { sender: 'user', text: input };
    setMessages((msgs) => [...msgs, userMsg]);
    setLoading(true);
    try {
      const aiReply = await askLibrarianAgent(input);
      setMessages((msgs) => [...msgs, { sender: 'ai', text: aiReply }]);
    } catch (err) {
      setMessages((msgs) => [...msgs, { sender: 'ai', text: "Sorry, there was an error contacting the librarian AI." }]);
      setError("Sorry, there was an error contacting the librarian AI.");
    }
    setInput('');
    setLoading(false);
  };

  return (
    <div style={{ border: '1px solid #ccc', padding: 16, borderRadius: 8, maxWidth: 400 }}>
      <h3>Librarian AI Agent</h3>
      <div style={{ minHeight: 120, marginBottom: 8 }}>
        {messages.map((msg, i) => (
          <div key={i} style={{ textAlign: msg.sender === 'user' ? 'right' : 'left' }}>
            <b>{msg.sender === 'user' ? 'You' : 'Librarian'}:</b> {msg.text}
          </div>
        ))}
        {loading && <div>Librarian is typing...</div>}
        {error && <div style={{ color: 'red' }}>{error}</div>}
      </div>
      <form onSubmit={sendMessage} style={{ display: 'flex', gap: 8 }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask the librarian..."
          style={{ flex: 1 }}
        />
        <button type="submit" disabled={loading}>Send</button>
      </form>
    </div>
  );
}
