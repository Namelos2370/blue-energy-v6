"use client";
import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot } from 'lucide-react';
import { Product, DeliveryZone } from '../data/store';
import { answer, Action } from '../lib/assistant';

export default function ChatBot({ products, zones, onOpenProduct }: { products: Product[]; zones: DeliveryZone[]; onOpenProduct: (id: number, color?: string) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const [messages, setMessages] = useState<{text: string, isBot: boolean, actions?: Action[]}[]>([
    { text: "Bonjour ! Bienvenue chez Blue Energy ⚡. Je connais tout le catalogue : demandez-moi les prix, le stock, une taille, la livraison ou le suivi de commande.", isBot: true }
  ]);

  // Les boutons rapides
  const quickQuestions = [
    "Vos prix ?",
    "Livraison à Douala ?",
    "Quelle taille pour 1m78 80kg ?",
    "J'ai 15000 FCFA",
    "Parler à un humain"
  ];

  // Auto-scroll vers le bas
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSend = async (text: string) => {
    if (!text.trim() || isTyping) return;
    setMessages(prev => [...prev, { text, isBot: false }]);
    setInputText("");
    setIsTyping(true);
    let reply: { text: string; actions?: Action[] };
    try {
      // Agent IA (si activé côté serveur), sinon assistant intégré
      const history = messages.slice(-8).map(m => ({ role: m.isBot ? 'assistant' : 'user', content: m.text }));
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [...history, { role: 'user', content: text }] }) });
      if (!res.ok) throw new Error('indisponible');
      const j = await res.json();
      reply = { text: j.text };
    } catch {
      reply = await answer(text, products, zones).catch(() => ({ text: "Petit souci technique. Écrivez-nous sur WhatsApp au +237 6 58 98 00 51." }));
    }
    setMessages(prev => [...prev, { text: reply.text, isBot: true, actions: reply.actions }]);
    setIsTyping(false);
  };

  return (
    <>
      {/* FENÊTRE DU CHATBOT */}
      {isOpen && (
        <div className="fixed bottom-20 right-4 w-80 md:w-96 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 flex flex-col overflow-hidden animate-in slide-in-from-bottom-4">
          
          {/* HEADER */}
          <div className="bg-[#0A1128] text-white p-4 flex justify-between items-center shadow-md">
            <div className="flex items-center gap-3">
               <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                 <Bot size={18} />
               </div>
               <div>
                 <span className="font-bold block text-sm leading-tight">Assistant Blue Energy</span>
                 <span className="text-[10px] text-blue-200 flex items-center gap-1"><span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span> En ligne</span>
               </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 p-1 rounded-full transition"><X size={18}/></button>
          </div>
          
          {/* ZONE DE MESSAGES */}
          <div className="h-80 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
            {messages.map((m, i) => (
                <div key={i} className={`flex ${m.isBot ? 'justify-start' : 'justify-end'}`}>
                    <div className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed shadow-sm ${m.isBot ? 'bg-white text-gray-800 rounded-tl-sm border border-gray-100' : 'bg-blue-600 text-white rounded-tr-sm'}`}>
                        <span className="whitespace-pre-line">{m.text}</span>
                        {m.actions && m.actions.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {m.actions.map((a, k) => <button key={k} onClick={() => { onOpenProduct(a.productId, a.color); setIsOpen(false); }} className="px-3 py-1 bg-[#0A1128] text-white rounded-full text-xs font-bold hover:bg-blue-900">{a.label}</button>)}
                          </div>
                        )}
                    </div>
                </div>
            ))}
            
            {/* Indicateur de frappe */}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-white border border-gray-100 p-4 rounded-2xl rounded-tl-sm shadow-sm flex gap-1 items-center">
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-100"></span>
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-200"></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* SUGGESTIONS RAPIDES */}
          {messages.length < 4 && !isTyping && (
            <div className="px-4 pb-2 bg-white">
               <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                  {quickQuestions.map((q, i) => (
                      <button key={i} onClick={() => handleSend(q)} className="whitespace-nowrap px-3 py-1.5 bg-blue-50 border border-blue-100 rounded-full text-xs font-bold text-blue-900 hover:bg-blue-100 transition">
                          {q}
                      </button>
                  ))}
               </div>
            </div>
          )}

          {/* ZONE DE SAISIE */}
          <div className="p-3 bg-white border-t border-gray-100 flex gap-2 items-center">
             <input 
               type="text" 
               placeholder="Écrivez votre question..." 
               className="flex-1 bg-gray-50 border border-gray-200 rounded-full px-4 py-2 text-sm outline-none focus:border-blue-500 transition"
               value={inputText}
               onChange={(e) => setInputText(e.target.value)}
               onKeyDown={(e) => e.key === 'Enter' && handleSend(inputText)}
             />
             <button 
                onClick={() => handleSend(inputText)}
                disabled={!inputText.trim()}
                className="w-10 h-10 bg-[#0A1128] text-white rounded-full flex items-center justify-center hover:bg-blue-900 transition disabled:opacity-50 disabled:hover:bg-[#0A1128]"
             >
               <Send size={16} className="ml-1" />
             </button>
          </div>
        </div>
      )}

      {/* BOUTON FLOTTANT D'OUVERTURE */}
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="fixed bottom-6 right-4 md:right-6 w-14 h-14 bg-[#0A1128] text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 transition duration-300 z-40 border-2 border-white"
      >
        {isOpen ? <X size={24} /> : <MessageCircle size={24} />}
      </button>
    </>
  );
}