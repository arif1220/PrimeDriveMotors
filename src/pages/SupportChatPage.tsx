import React, { useEffect, useRef, useState } from 'react';
import { Lock, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useApp } from '../contexts/AppContext';
import { db } from '../firebase/config';
import type { ChatMessage, SupportChat } from '../types/models';
import { makeSafeId } from '../utils/businessRules';

export const SupportChatPage: React.FC = () => {
  const { user, profile, isAdmin, navigate, pushToast } = useApp();
  const [chatMeta, setChatMeta] = useState<SupportChat | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [subject, setSubject] = useState('Car Inquiry / Test-Drive Support');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      setChatMeta(null);
      return;
    }

    const chatRef = doc(db, 'supportChats', user.uid);
    const unsubMeta = onSnapshot(
      chatRef,
      (snap) => {
        if (snap.exists()) {
          setChatMeta(snap.data() as SupportChat);
        } else {
          setChatMeta(null);
        }
      },
      () => {
        // Ignore transient offline reads
      },
    );

    const msgsQuery = query(
      collection(db, 'supportChats', user.uid, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150),
    );
    const unsubMsgs = onSnapshot(
      msgsQuery,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      () => {
        // Handled quietly before chat thread exists
      },
    );

    return () => {
      unsubMeta();
      unsubMsgs();
    };
  }, [user]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    const text = draft.trim();
    if (!text) return;

    setSending(true);
    try {
      const chatRef = doc(db, 'supportChats', user.uid);
      const existing = await getDoc(chatRef);
      const senderName = profile?.displayName || user.displayName || user.email || 'Customer';

      if (!existing.exists()) {
        await setDoc(chatRef, {
          id: user.uid,
          customerId: user.uid,
          customerName: senderName.slice(0, 120),
          customerEmail: (user.email || '').slice(0, 200),
          status: 'open',
          subject: subject.trim().slice(0, 160) || 'Support Chat',
          lastMessageText: text.slice(0, 500),
          lastSenderRole: 'customer',
          unreadForAdmin: 1,
          unreadForCustomer: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(chatRef, {
          customerName: senderName.slice(0, 120),
          subject: subject.trim().slice(0, 160) || existing.data().subject || 'Support Chat',
          lastMessageText: text.slice(0, 500),
          lastSenderRole: 'customer',
          status: 'open',
          unreadForAdmin: increment(1),
          unreadForCustomer: 0,
          updatedAt: serverTimestamp(),
        });
      }

      const msgId = makeSafeId('msg');
      await setDoc(doc(db, 'supportChats', user.uid, 'messages', msgId), {
        id: msgId,
        chatId: user.uid,
        senderUid: user.uid,
        senderName: senderName.slice(0, 120),
        senderRole: 'customer',
        text: text.slice(0, 2000),
        createdAt: serverTimestamp(),
      });

      setDraft('');
    } catch {
      pushToast('Unable to send message. Please check your connection and try again.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] min-h-[82vh]">
      <section className="bg-[#0A0F1A] text-white py-12 border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Admin-Panel-Only Support
            </p>
            <h1 className="font-display font-extrabold text-3xl mt-1 tracking-tight">
              Live Customer Support Chat
            </h1>
            <p className="text-slate-300 text-sm mt-1">
              Every message routes directly to our Admin Panel Support Inbox. No email tickets or
              third-party bots.
            </p>
          </div>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2.5 rounded-lg bg-amber-500 text-[#0A0F1A] font-semibold text-sm hover:bg-amber-400 shrink-0 cursor-pointer"
            >
              Open Admin Chat Inbox
            </button>
          ) : null}
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {!user ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="font-display font-bold text-2xl text-[#0A0F1A]">
              Sign In to Chat with Admin Support
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              To keep your crypto transaction hashes and delivery address private, live support
              chats are tied securely to your signed-in account and visible only to Admin.
            </p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-6 py-3 rounded-lg bg-[#0A0F1A] text-white font-semibold text-sm hover:bg-amber-500 hover:text-[#0A0F1A] transition-colors cursor-pointer"
            >
              Sign In or Create Account
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[580px]">
            {/* Chat header */}
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#0A0F1A] text-amber-400 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-display font-bold text-sm text-[#0A0F1A]">
                    PrimeDrive Admin Desk
                  </p>
                  <p className="text-xs text-slate-500">
                    Thread status:{' '}
                    <span className="font-semibold uppercase text-emerald-700">
                      {chatMeta?.status || 'Ready to start'}
                    </span>
                  </p>
                </div>
              </div>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Chat topic"
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white sm:w-64 focus:outline-none focus:border-amber-500"
                aria-label="Support topic"
              />
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F8FAFC]">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-2">
                  <MessageSquare className="w-10 h-10 text-slate-300" />
                  <p className="font-semibold text-sm text-slate-700">
                    Start a private conversation with Admin
                  </p>
                  <p className="text-xs max-w-sm">
                    Ask about car specs, distance petrol fees, crypto txHash checks, or doorstep
                    test-drive scheduling. Replies appear here in real time.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const mine = msg.senderRole === 'customer';
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          mine
                            ? 'bg-[#0A0F1A] text-white rounded-br-sm'
                            : 'bg-white border border-amber-200 text-[#0A0F1A] rounded-bl-sm'
                        }`}
                      >
                        <p
                          className={`text-[10px] font-semibold uppercase tracking-wider mb-1 ${
                            mine ? 'text-amber-300' : 'text-amber-700'
                          }`}
                        >
                          {mine ? 'You' : 'Showroom Admin'}
                        </p>
                        <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form onSubmit={handleSend} className="p-4 border-t border-slate-200 bg-white flex gap-2.5">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type your message to Admin..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
