import React, { useEffect, useState } from 'react';
import { MessageSquare, Star } from 'lucide-react';
import { collection, getDocs, limit, query, serverTimestamp, setDoc, where, doc } from 'firebase/firestore';
import { useApp } from '../contexts/AppContext';
import { db } from '../firebase/config';
import type { ReviewItem } from '../types/models';
import { DEFAULT_REVIEWS } from '../data/catalog';
import { makeSafeId } from '../utils/businessRules';

export const ReviewsPage: React.FC = () => {
  const { user, profile, cars, navigate, pushToast } = useApp();
  const [reviews, setReviews] = useState<ReviewItem[]>(DEFAULT_REVIEWS);
  const [carTitle, setCarTitle] = useState(cars[0]?.title || '');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'reviews'), where('approved', '==', true), limit(50)),
        );
        if (!snap.empty) {
          const firestoreReviews = snap.docs.map((d) => d.data() as ReviewItem);
          setReviews(firestoreReviews);
        } else {
          setReviews(DEFAULT_REVIEWS);
        }
      } catch {
        setReviews(DEFAULT_REVIEWS);
      }
    };
    void load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (comment.trim().length < 5) {
      pushToast('Please write a short review before submitting.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const id = makeSafeId('rev');
      await setDoc(doc(db, 'reviews', id), {
        id,
        customerId: user.uid,
        customerName: profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Buyer',
        carTitle: carTitle || 'Showroom Vehicle',
        rating,
        comment: comment.trim().slice(0, 1500),
        approved: false,
        createdAt: serverTimestamp(),
      });
      setComment('');
      pushToast('Review submitted! It will appear once verified by Admin.', 'success');
    } catch {
      pushToast('Could not submit review right now.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] min-h-[82vh]">
      <section className="bg-[#0A0F1A] text-white py-14 border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            Showroom Feedback
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl mt-1">
            Buyer Reviews
          </h1>
          <p className="text-slate-300 mt-2 text-sm sm:text-base max-w-2xl">
            Driver and buyer feedback highlighting the doorstep test-drive and crypto dispatch experience.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          {reviews.map((rev) => (
            <article key={rev.id} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <p className="font-display font-bold text-base text-[#0A0F1A]">{rev.customerName}</p>
                  {rev.customerId !== 'sample_showcase' && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                      Verified
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
              </div>
              <p className="text-xs text-slate-500 uppercase tracking-wider">{rev.carTitle}</p>
              <p className="text-sm text-slate-700 leading-relaxed pt-1">{rev.comment}</p>
            </article>
          ))}
        </div>

        <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-[#0A0F1A]">Share Your Experience</h2>
          {!user ? (
            <div className="space-y-3 text-sm text-slate-600">
              <p>Sign in to submit a review for Admin verification.</p>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full py-2.5 rounded-lg bg-[#0A0F1A] text-white font-semibold text-sm cursor-pointer"
              >
                Sign In to Review
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Vehicle</label>
                <select
                  value={carTitle}
                  onChange={(e) => setCarTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {cars.map((c) => (
                    <option key={c.id} value={c.title}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Rating</label>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value={5}>5 Stars — Excellent</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Good</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Needs Improvement</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Review</label>
                <textarea
                  rows={4}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How was the doorstep delivery, driver, and test drive?"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit for Approval'}
              </button>
            </form>
          )}
          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => navigate('/chat')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              Need direct support? Chat with Admin
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};

export const LegalPageView: React.FC<{ slug: string }> = ({ slug }) => {
  const { legalPages, navigate } = useApp();
  const page = legalPages.find((p) => p.slug === slug) || legalPages[0];

  return (
    <div className="bg-[#F8FAFC] min-h-[75vh] py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 space-y-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
          Showroom Policy
        </p>
        <h1 className="font-display font-extrabold text-3xl text-[#0A0F1A]">{page?.title}</h1>
        <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-wrap">
          {page?.body}
        </p>
        <div className="pt-6 border-t border-slate-100 flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-slate-600 hover:text-[#0A0F1A] font-medium cursor-pointer"
          >
            &larr; Back to Showroom
          </button>
          <button
            type="button"
            onClick={() => navigate('/chat')}
            className="text-amber-700 font-semibold hover:underline cursor-pointer"
          >
            Ask Admin in Live Chat
          </button>
        </div>
      </div>
    </div>
  );
};
