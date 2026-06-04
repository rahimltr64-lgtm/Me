/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, X, Send, Bot, User, RefreshCw, Package, ArrowLeft, Check, Compass } from 'lucide-react';
import { Order, OrderStatus } from '../types.js';

interface Message {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  actions?: { label: string; text: string }[];
  orderCard?: {
    id: string;
    storeName: string;
    finalTotal: number;
    status: OrderStatus;
    createdAt: string;
    trackingUpdates: { status: OrderStatus; timestamp: string; description: string }[];
  };
  timestamp: Date;
}

interface ChatbotProps {
  token: string | null;
  onLoginRequest?: () => void;
  onNavigateToProducts?: () => void;
}

export default function Chatbot({ token, onLoginRequest, onNavigateToProducts }: ChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'مرحباً بك في مساعد سوق المتاجر الذكي! 🌸\nيمكنني مساعدتك في تتبع طلبيتك الأخيرة بلمحة، أو معرفة شروط الشحن سياسات الارتجاع المريحة وسداد الدفعات. بمَ تبغى أن أساعدك اليوم؟',
      actions: [
        { label: '📦 تتبع شحنتي الأخيرة', text: 'تتبع طلبي' },
        { label: '🔄 سياسة الارتجاع والاستبدال', text: 'ما هي سياسة الارتجاع؟' },
        { label: '🚚 أسعار ومواعيد الشحن', text: 'كيف يعمل الشحن؟' },
        { label: '💳 وسائل الدفع المقبولة', text: 'ما هي طرق الدفع المتوفرة؟' }
      ],
      timestamp: new Date()
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll logic
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    // Append user message
    const userMsg: Message = {
      id: 'user_' + Date.now(),
      sender: 'user',
      text: textToSend,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);

    // Context instructions for actions mapping
    if (textToSend === 'تسجيل دخول' && onLoginRequest) {
      setIsLoading(false);
      onLoginRequest();
      setMessages(prev => [...prev, {
        id: 'bot_' + Date.now(),
        sender: 'bot',
        text: 'تم استدعاء لوحة تسجيل الدخول لك بالأعلى لتسهيل متابعة حسابك! 🔑',
        timestamp: new Date()
      }]);
      return;
    }

    if (textToSend === 'عرض المنتجات' && onNavigateToProducts) {
      setIsLoading(false);
      onNavigateToProducts();
      setMessages(prev => [...prev, {
        id: 'bot_' + Date.now(),
        sender: 'bot',
        text: 'تم توجيهك إلى كتالوج المنتجات الرئيسي لاستكشاف المتاجر! 🛍️',
        timestamp: new Date()
      }]);
      return;
    }

    try {
      const headers: HeadersInit = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/chatbot', {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: textToSend })
      });

      if (!res.ok) {
        throw new Error('فشل الاتصال بخادم الذكاء الاصطناعي');
      }

      const data = await res.json();

      const botMsg: Message = {
        id: 'bot_' + Date.now(),
        sender: 'bot',
        text: data.reply,
        actions: data.actions,
        orderCard: data.orderCard,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, botMsg]);
    } catch (err: any) {
      setMessages(prev => [...prev, {
        id: 'err_' + Date.now(),
        sender: 'bot',
        text: 'عذراً، حدث خطأ أثناء محاولة الاتصال بالبوت المساعد. يرجى التأكد من تشغيل الخادم والمحاولة مجدداً.',
        timestamp: new Date()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
        return <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-full font-medium">بانتظار الموافقة</span>;
      case 'processing':
        return <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded-full font-medium">قيد التجهيز</span>;
      case 'shipped':
        return <span className="bg-purple-100 text-purple-800 text-xs px-2 py-0.5 rounded-full font-medium">تم الشحن</span>;
      case 'delivered':
        return <span className="bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded-full font-medium">تم التوصيل</span>;
      case 'cancelled':
        return <span className="bg-rose-100 text-rose-800 text-xs px-2 py-0.5 rounded-full font-medium">ملغي</span>;
      default:
        return <span className="bg-slate-100 text-slate-800 text-xs px-2 py-0.5 rounded-full font-medium">{status}</span>;
    }
  };

  return (
    <div id="ai-chatbot-system" className="fixed bottom-6 right-6 z-50">
      {/* Floating launcher trigger */}
      <motion.button
        id="btn-chatbot-toggle"
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className="w-14 h-14 rounded-full bg-linear-to-r from-blue-600 to-sky-500 shadow-xl flex items-center justify-center text-white cursor-pointer hover:shadow-2xl focus:outline-hidden"
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div
              key="close-icon"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <X className="w-6 h-6" />
            </motion.div>
          ) : (
            <motion.div
              key="chat-icon"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="relative"
            >
              <MessageSquare className="w-6 h-6" />
              <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-[10px] text-white px-1.5 py-0.5 rounded-full font-bold animate-pulse">ذكي</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Main chat dialogue screen */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="chatbot-window"
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="absolute bottom-16 right-0 w-[380px] sm:w-[420px] max-w-[calc(100vw-2rem)] h-[580px] bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden"
          >
            {/* Header section */}
            <div className="bg-linear-to-r from-blue-600 to-sky-500 text-white p-4 flex items-center justify-between shadow-md">
              <div className="flex items-center space-x-3 space-x-reverse">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-xs relative">
                  <Bot className="w-6 h-6 text-white" />
                  <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 border-2 border-blue-600 rounded-full"></span>
                </div>
                <div>
                  <h3 className="font-bold text-sm tracking-tight">سوق بوت (SouqAI)</h3>
                  <p className="text-[10px] text-sky-100 font-mono">حالة المستشار: متصل بالخادم</p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Chat logs body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
              {messages.map((msg) => (
                <div key={msg.id} className="space-y-2">
                  <div className={`flex ${msg.sender === 'user' ? 'justify-start' : 'justify-end'} items-start space-x-2 space-x-reverse`}>
                    {/* Bot Icon */}
                    {msg.sender === 'bot' && (
                      <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    {/* Chat Bubble card */}
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                      msg.sender === 'user'
                        ? 'bg-slate-200 text-slate-800 rounded-tr-none'
                        : 'bg-white text-slate-700 rounded-tl-none border border-slate-100'
                    }`}>
                      <p className="whitespace-pre-line font-medium">{msg.text}</p>
                      <span className="block text-[9px] text-slate-400 mt-1 text-left font-mono">
                        {msg.timestamp.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}
                      </span>
                    </div>

                    {/* User Icon */}
                    {msg.sender === 'user' && (
                      <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>

                  {/* Rendering specific Interactive Order Card if returned */}
                  {msg.orderCard && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mr-9 mr-reverse ml-3 p-4 bg-white rounded-2xl border border-blue-100 shadow-sm space-y-3"
                    >
                      <div className="flex justify-between items-center bg-blue-50/50 p-2.5 rounded-xl border border-blue-50">
                        <div className="flex items-center space-x-2 space-x-reverse text-blue-800">
                          <Package className="w-4 h-4" />
                          <span className="font-bold text-xs font-mono">طلب #{msg.orderCard.id}</span>
                        </div>
                        {getStatusBadge(msg.orderCard.status)}
                      </div>

                      <div className="text-xs text-slate-500 space-y-1">
                        <p>🏪 المتجر: <span className="font-semibold text-slate-800">{msg.orderCard.storeName}</span></p>
                        <p>💵 الحساب الإجمالي: <span className="font-semibold text-blue-600">${msg.orderCard.finalTotal}</span></p>
                        <p>🗓️ التاريخ: <span className="font-mono">{new Date(msg.orderCard.createdAt).toLocaleString('ar-EG')}</span></p>
                      </div>

                      {/* Timeline Steps */}
                      <div className="border-t border-slate-100 pt-3 mt-2">
                        <h4 className="text-[11px] font-bold text-slate-700 mb-2.5">خطوات تقدم الشحنة اللوجستية:</h4>
                        <div className="relative border-r border-slate-100 pr-4 mr-2 space-y-4">
                          {msg.orderCard.trackingUpdates.map((update, idx) => (
                            <div key={idx} className="relative">
                              {/* Dot status timeline icon */}
                              <span className={`absolute right-[-21px] top-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center border-2 bg-white ${
                                idx === msg.orderCard!.trackingUpdates.length - 1
                                  ? 'border-blue-600 bg-blue-50 text-blue-600 scale-110 animate-pulse'
                                  : 'border-slate-300 text-slate-400'
                              }`}>
                                {idx === msg.orderCard!.trackingUpdates.length - 1 ? (
                                  <span className="w-1.5 h-1.5 bg-blue-600 rounded-full"></span>
                                ) : (
                                  <Check className="w-2.5 h-2.5 text-slate-400" />
                                )}
                              </span>
                              
                              <div className="text-[11px]">
                                <span className="block text-slate-400 text-[9px] font-mono mb-0.5">
                                  {new Date(update.timestamp).toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <p className={`font-semibold ${idx === msg.orderCard!.trackingUpdates.length - 1 ? 'text-blue-600' : 'text-slate-600'}`}>
                                  {update.description}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Actions Chips pills list */}
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="flex flex-wrap gap-2 mr-9 mr-reverse ml-3 mt-1.5">
                      {msg.actions.map((act, actIdx) => (
                        <button
                          key={actIdx}
                          onClick={() => handleSendMessage(act.text)}
                          className="bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-blue-600 hover:text-blue-700 text-xs px-3 py-1.5 rounded-full transition-all duration-200 shadow-xs cursor-pointer focus:outline-hidden"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Typing loader animation */}
              {isLoading && (
                <div id="chatbot-typing-loader" className="flex justify-end items-start space-x-2 space-x-reverse">
                  <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="bg-white border border-slate-100 rounded-2xl px-4 py-2.5 text-sm shadow-xs rounded-tl-none">
                    <div className="flex space-x-1 space-x-reverse py-1">
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input form */}
            <form
              id="chatbot-input-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage(inputText);
              }}
              className="p-3 bg-white border-t border-slate-100 flex items-center space-x-2 space-x-reverse"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="اسألني عن تتبع طلبك، سياسة الإرجاع..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-full px-4 py-2 text-xs focus:outline-hidden focus:border-blue-400 font-medium"
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={!inputText.trim() || isLoading}
                className="w-9 h-9 rounded-full bg-blue-600 disabled:bg-slate-300 text-white flex items-center justify-center hover:bg-blue-700 transition-colors cursor-pointer shrink-0 focus:outline-hidden"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
