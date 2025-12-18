import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Send, MapPin, BarChart3, Settings, Mic, Image as ImageIcon, AlertCircle, CheckCircle } from 'lucide-react';
import L from 'leaflet';
import 'leaflet.heat';

interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  severity?: 'critical' | 'high' | 'medium' | 'low';
}

interface LocationData {
  lat: number;
  lng: number;
  label: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
}

const SEVERITY_COLORS: Record<string, string> = {
  critical: '#ff4444',
  high: '#ff9900',
  medium: '#ffcc00',
  low: '#44cc44'
};

export default function CalibrexOSINTStudio() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey] = useState(() => 
    localStorage.getItem('gemini_api_key') || ''
  );
  const [showApiInput, setShowApiInput] = useState(!apiKey);
  const [locations, setLocations] = useState<LocationData[]>([]);
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (mapRef.current && !mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapRef.current).setView([20, 0], 2);
      
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
        opacity: 0.8
      }).addTo(mapInstanceRef.current);
    }
  }, []);

  const handleApiKeySave = () => {
    if (apiKey.trim()) {
      localStorage.setItem('gemini_api_key', apiKey);
      setShowApiInput(false);
    }
  };

  const getSeverityFromResponse = (text: string): 'critical' | 'high' | 'medium' | 'low' => {
    const lowerText = text.toLowerCase();
    if (lowerText.includes('critical') || lowerText.includes('emergency')) return 'critical';
    if (lowerText.includes('high') || lowerText.includes('severe')) return 'high';
    if (lowerText.includes('medium') || lowerText.includes('moderate')) return 'medium';
    return 'low';
  };

  const handleSend = async () => {
    if (!input.trim() || !apiKey.trim()) {
      alert('Please enter your Gemini API key first');
      setShowApiInput(true);
      return;
    }

    setLoading(true);
    const userMessage: Message = {
      id: Math.random().toString(),
      type: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

      const systemPrompt = `You are Calibrex OSINT Studio - an advanced open-source intelligence analysis system specializing in geopolitical analysis, defense reporting, and security intelligence. You provide tactical analysis with severity ratings (critical/high/medium/low). Format responses with clear sections, data points, and actionable intelligence.`;

      const response = await model.generateContent({
        contents: [
          {
            role: 'user',
            parts: [{ text: systemPrompt + '\n\nUser Query: ' + input }]
          }
        ]
      });

      const assistantMessage: Message = {
        id: Math.random().toString(),
        type: 'assistant',
        content: response.response.text(),
        timestamp: new Date(),
        severity: getSeverityFromResponse(response.response.text())
      };

      setMessages(prev => [...prev, assistantMessage]);

      // Parse location data if mentioned
      const locationRegex = /(?:location|coordinates|latitude|longitude):\s*([-\d.]+)[,\s]+([-\d.]+)/gi;
      const matches = [...response.response.text().matchAll(locationRegex)];
      
      if (matches.length > 0) {
        const newLocations = matches.map(match => ({
          lat: parseFloat(match[1]),
          lng: parseFloat(match[2]),
          label: input.substring(0, 30),
          severity: getSeverityFromResponse(response.response.text()) as 'critical' | 'high' | 'medium' | 'low'
        }));
        setLocations(prev => [...prev, ...newLocations]);

        // Update map markers
        if (mapInstanceRef.current) {
          newLocations.forEach(loc => {
            L.circleMarker([loc.lat, loc.lng], {
              radius: 8,
              fillColor: SEVERITY_COLORS[loc.severity],
              color: SEVERITY_COLORS[loc.severity],
              weight: 2,
              opacity: 0.8,
              fillOpacity: 0.7
            }).bindPopup(loc.label).addTo(mapInstanceRef.current!);
          });
        }
      }
    } catch (error) {
      const errorMessage: Message = {
        id: Math.random().toString(),
        type: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Failed to get response'}`,
        timestamp: new Date(),
        severity: 'critical'
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const getSeverityIcon = (severity?: string) => {
    switch (severity) {
      case 'critical':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'high':
        return <AlertCircle className="w-4 h-4 text-orange-500" />;
      case 'medium':
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      case 'low':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="flex h-screen bg-calibrex-dark text-calibrex-text font-sans">
      {/* Left Sidebar */}
      <div className="w-64 bg-calibrex-surface border-r border-calibrex-teal/20 p-4 flex flex-col">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-calibrex-gold">CALIBREX</h1>
          <p className="text-xs text-calibrex-muted uppercase tracking-wider">OSINT Studio</p>
        </div>

        <div className="flex-1 space-y-2 mb-4">
          <button className="w-full px-4 py-2 bg-calibrex-teal/20 hover:bg-calibrex-teal/40 rounded border border-calibrex-teal/40 text-sm transition">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              <span>Analysis</span>
            </div>
          </button>
          <button className="w-full px-4 py-2 bg-calibrex-teal/20 hover:bg-calibrex-teal/40 rounded border border-calibrex-teal/40 text-sm transition">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              <span>Map View</span>
            </div>
          </button>
        </div>

        <button 
          onClick={() => setShowApiInput(true)}
          className="w-full px-4 py-2 bg-calibrex-teal/10 hover:bg-calibrex-teal/20 rounded border border-calibrex-teal/40 text-sm flex items-center gap-2 transition"
        >
          <Settings className="w-4 h-4" />
          <span>API Settings</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="h-16 bg-calibrex-surface border-b border-calibrex-teal/20 px-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Intelligence Dashboard</h2>
          <div className="flex gap-2">
            <button className="p-2 hover:bg-calibrex-teal/20 rounded transition">
              <Mic className="w-5 h-5" />
            </button>
            <button className="p-2 hover:bg-calibrex-teal/20 rounded transition">
              <ImageIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex gap-4 p-4 overflow-hidden">
          {/* Chat Area */}
          <div className="flex-1 flex flex-col bg-calibrex-surface/30 rounded-lg border border-calibrex-teal/20 overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                <div className="flex items-center justify-center h-full text-center">
                  <div>
                    <p className="text-2xl font-bold text-calibrex-gold mb-2">Welcome to OSINT Studio</p>
                    <p className="text-calibrex-muted">Start your intelligence analysis by typing a query</p>
                  </div>
                </div>
              ) : (
                messages.map(msg => (
                  <div key={msg.id} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-2xl px-4 py-3 rounded-lg border ${
                      msg.type === 'user' 
                        ? 'bg-calibrex-teal/20 border-calibrex-teal/40' 
                        : `bg-calibrex-surface-light border-calibrex-teal/20 ${msg.severity ? 'border-l-4' : ''}`
                    }`}
                    style={msg.severity ? { borderLeftColor: SEVERITY_COLORS[msg.severity] } : {}}
                    >
                      <div className="flex items-start gap-2">
                        {getSeverityIcon(msg.severity)}
                        <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="border-t border-calibrex-teal/20 p-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && handleSend()}
                  placeholder="Enter intelligence query..."
                  className="flex-1 bg-calibrex-navy border border-calibrex-teal/40 rounded px-3 py-2 text-sm focus:outline-none focus:border-calibrex-teal/60 focus:ring-1 focus:ring-calibrex-teal/20"
                  disabled={loading}
                />
                <button
                  onClick={handleSend}
                  disabled={loading}
                  className="px-4 py-2 bg-calibrex-teal hover:bg-calibrex-teal/80 rounded text-calibrex-navy font-semibold text-sm transition disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Map Area */}
          <div className="w-80 bg-calibrex-surface/30 rounded-lg border border-calibrex-teal/20 overflow-hidden">
            <div className="h-full" ref={mapRef}></div>
          </div>
        </div>
      </div>

      {/* API Key Modal */}
      {showApiInput && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-calibrex-surface border border-calibrex-teal/40 rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-bold text-calibrex-gold mb-4">Enter Gemini API Key</h3>
            <p className="text-sm text-calibrex-muted mb-4">Get your free API key from https://ai.google.dev</p>
            <input
              type="password"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder="paste-your-api-key-here"
              className="w-full bg-calibrex-navy border border-calibrex-teal/40 rounded px-3 py-2 text-sm focus:outline-none focus:border-calibrex-teal/60 mb-4 font-mono"
            />
            <div className="flex gap-2">
              <button
                onClick={handleApiKeySave}
                className="flex-1 px-4 py-2 bg-calibrex-teal hover:bg-calibrex-teal/80 rounded text-calibrex-navy font-semibold text-sm transition"
              >
                Save
              </button>
              {apiKey && (
                <button
                  onClick={() => setShowApiInput(false)}
                  className="flex-1 px-4 py-2 bg-calibrex-teal/20 hover:bg-calibrex-teal/30 rounded border border-calibrex-teal/40 font-semibold text-sm transition"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
