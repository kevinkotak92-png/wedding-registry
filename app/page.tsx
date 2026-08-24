"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
  Plus,
  Gift,
  Check,
  ExternalLink,
  Loader2,
  Sparkles,
  Users,
  QrCode,
  Lock,
  Trash2,
  ClipboardList,
  Heart,
  Copy,
  Mail,
  Send,
  CheckCircle2,
  MessageSquare,
} from "lucide-react";

interface Item {
  id: string;
  title: string;
  description: string | null;
  price: number | null;
  currency: string;
  image_url: string | null;
  product_url: string;
  category: string;
  is_purchased: boolean;
  is_group_gift: boolean;
  target_amount: number;
  collected_amount: number;
  reserved_until: string | null;
}

interface Reservation {
  id: string;
  item_id: string | null;
  guest_name: string;
  guest_email: string | null;
  guest_message: string | null;
  contribution_amount: number | null;
  created_at: string;
}

export default function Home() {
  const [items, setItems] = useState<Item[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [saving, setSaving] = useState(false);

  // Discreet Couple Admin Mode
  const [isAdmin, setIsAdmin] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showReservationsModal, setShowReservationsModal] = useState(false);
  const [enteredPin, setEnteredPin] = useState("");
  const ADMIN_PIN = "1234";

  // Couple UPI details
  const COUPLE_UPI_ID = "kevin.kotak92@okicici";
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Add Item Modal Form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [category, setCategory] = useState("Home & Living");
  const [isGroupGift, setIsGroupGift] = useState(false);

  // Group Contribution Modal state
  const [selectedGroupItem, setSelectedGroupItem] = useState<Item | null>(null);
  const [groupContributorName, setGroupContributorName] = useState("");
  const [groupContributionAmount, setGroupContributionAmount] = useState("");
  const [submittingContribution, setSubmittingContribution] = useState(false);

  // Mark as Purchased Confirmation Modal
  const [purchasingItem, setPurchasingItem] = useState<Item | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [submittingPurchase, setSubmittingPurchase] = useState(false);

  // Standalone Wedding Wishes Form state
  const [wishName, setWishName] = useState("");
  const [wishMessage, setWishMessage] = useState("");
  const [submittingWish, setSubmittingWish] = useState(false);
  const [wishSubmitted, setWishSubmitted] = useState(false);

  useEffect(() => {
    fetchItems();
    fetchReservations();

    // Subscribe to realtime item changes
    const itemsChannel = supabase
      .channel("realtime-items-channel")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "items" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setItems((prev) => [payload.new as Item, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            setItems((prev) =>
              prev.map((item) =>
                item.id === payload.new.id ? (payload.new as Item) : item
              )
            );
          } else if (payload.eventType === "DELETE") {
            setItems((prev) => prev.filter((item) => item.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    // Subscribe to realtime reservations / wishes changes
    const reservationsChannel = supabase
      .channel("realtime-reservations-channel")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setReservations((prev) => [payload.new as Reservation, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            setReservations((prev) =>
              prev.map((r) =>
                r.id === payload.new.id ? (payload.new as Reservation) : r
              )
            );
          } else if (payload.eventType === "DELETE") {
            setReservations((prev) =>
              prev.filter((r) => r.id !== payload.old.id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(itemsChannel);
      supabase.removeChannel(reservationsChannel);
    };
  }, []);

  async function fetchItems() {
    setLoading(true);
    const { data, error } = await supabase
      .from("items")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) setItems(data);
    setLoading(false);
  }

  async function fetchReservations() {
    const { data, error } = await supabase
      .from("reservations")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setReservations(data);
    }
  }

  async function handleScrape() {
    if (!urlInput) return;
    setScraping(true);
    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput }),
      });
      const data = await res.json();
      if (data.title) setTitle(data.title);
      if (data.image) setImageUrl(data.image);
      if (data.price) setPrice(data.price.toString());
    } catch {
      alert("Could not automatically retrieve details. Please fill them manually below.");
    } finally {
      setScraping(false);
    }
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!title || !urlInput) return;
    setSaving(true);

    const parsedPrice = price ? parseFloat(price) : 0;

    const { error } = await supabase.from("items").insert([
      {
        title,
        price: parsedPrice,
        image_url: imageUrl || null,
        product_url: urlInput,
        category,
        currency: "INR",
        is_purchased: false,
        is_group_gift: isGroupGift,
        target_amount: isGroupGift ? parsedPrice : 0,
        collected_amount: 0,
      },
    ]);

    if (!error) {
      setUrlInput("");
      setTitle("");
      setPrice("");
      setImageUrl("");
      setIsGroupGift(false);
      setShowAddModal(false);
      fetchItems();
    } else {
      alert("Error saving item: " + error.message);
    }
    setSaving(false);
  }

  async function handleDeleteItem(id: string) {
    if (!confirm("Are you sure you want to remove this gift from the registry?")) return;
    const { error } = await supabase.from("items").delete().eq("id", id);
    if (!error) setItems((prev) => prev.filter((item) => item.id !== id));
  }

  // Handle Mark as Purchased
  async function handleConfirmPurchase(e: React.FormEvent) {
    e.preventDefault();
    if (!purchasingItem) return;
    setSubmittingPurchase(true);

    const guest = buyerName.trim() || "A Loving Guest";

    const { error: resError } = await supabase.from("reservations").insert([
      {
        item_id: purchasingItem.id,
        guest_name: guest,
        guest_email: null,
        guest_message: "Purchased the complete gift.",
        contribution_amount: purchasingItem.price,
      },
    ]);

    if (resError) {
      alert("Note: Could not record purchaser details: " + resError.message);
    }

    const { error: itemError } = await supabase
      .from("items")
      .update({ is_purchased: true })
      .eq("id", purchasingItem.id);

    if (itemError) {
      alert("Error updating item: " + itemError.message);
    }

    setSubmittingPurchase(false);
    setPurchasingItem(null);
    setBuyerName("");
    fetchItems();
    fetchReservations();
  }

  // Handle Group Fund Contribution
  async function handleConfirmGroupContribution(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGroupItem || !groupContributionAmount) return;
    setSubmittingContribution(true);

    const amount = parseFloat(groupContributionAmount);
    const guest = groupContributorName.trim() || "A Loving Guest";

    const { error: resError } = await supabase.from("reservations").insert([
      {
        item_id: selectedGroupItem.id,
        guest_name: guest,
        guest_email: null,
        guest_message: `Contributed ₹${amount.toLocaleString("en-IN")} via UPI`,
        contribution_amount: amount,
      },
    ]);

    if (resError) {
      alert("Note: Could not record contribution: " + resError.message);
    }

    const newCollected = (selectedGroupItem.collected_amount || 0) + amount;
    const isFullyFunded = newCollected >= selectedGroupItem.target_amount;

    const { error: itemError } = await supabase
      .from("items")
      .update({
        collected_amount: newCollected,
        is_purchased: isFullyFunded,
      })
      .eq("id", selectedGroupItem.id);

    if (itemError) {
      alert("Error updating item: " + itemError.message);
    }

    setSubmittingContribution(false);
    setSelectedGroupItem(null);
    setGroupContributorName("");
    setGroupContributionAmount("");
    fetchItems();
    fetchReservations();
  }

  // Handle Standalone Wedding Wish Submission
  async function handleSendWish(e: React.FormEvent) {
    e.preventDefault();
    if (!wishName.trim() || !wishMessage.trim()) return;
    setSubmittingWish(true);

    const { error } = await supabase.from("reservations").insert([
      {
        item_id: null,
        guest_name: wishName.trim(),
        guest_email: null,
        guest_message: wishMessage.trim(),
        contribution_amount: null,
      },
    ]);

    if (error) {
      alert("Error sending message: " + error.message);
    } else {
      setWishSubmitted(true);
      setWishName("");
      setWishMessage("");
      fetchReservations();
    }
    setSubmittingWish(false);
  }

  function copyUpiToClipboard() {
    navigator.clipboard.writeText(COUPLE_UPI_ID);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2500);
  }

  return (
    <main className="min-h-screen bg-[#F8F5EF] text-[#20232A] font-sans antialiased selection:bg-[#E4D6B8] selection:text-[#17253A]">
      {/* Floating Couple Mode Bar (Admin only) */}
      {isAdmin && (
        <div className="fixed top-4 right-4 z-50 bg-[#17253A] text-[#F8F5EF] px-4 py-2.5 rounded-full shadow-xl flex items-center gap-3 border border-[#C7A96B]/40 text-xs">
          <span className="flex items-center gap-1.5 text-[#C7A96B] font-medium tracking-wide">
            <Lock className="w-3.5 h-3.5" /> Couple Mode
          </span>
          <div className="h-3 w-[1px] bg-[#C7A96B]/40" />
          <button
            onClick={() => {
              fetchReservations();
              setShowReservationsModal(true);
            }}
            className="hover:text-[#C7A96B] transition flex items-center gap-1.5 font-medium"
          >
            <ClipboardList className="w-3.5 h-3.5" /> Activity ({reservations.length})
          </button>
          <div className="h-3 w-[1px] bg-[#C7A96B]/40" />
          <button
            onClick={() => setShowAddModal(true)}
            className="hover:text-[#C7A96B] transition flex items-center gap-1.5 font-medium"
          >
            <Plus className="w-3.5 h-3.5" /> Add Gift
          </button>
          <button
            onClick={() => setIsAdmin(false)}
            className="text-stone-400 hover:text-white underline ml-1"
          >
            Exit
          </button>
        </div>
      )}

      {/* SECTION 1: Personal Hero */}
      <header className="relative pt-24 pb-20 px-6 sm:px-12 text-center overflow-hidden border-b border-[#E4D6B8]/70 bg-[#F8F5EF]">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="inline-flex items-center justify-center gap-2 text-xs uppercase tracking-[0.25em] text-[#C7A96B] font-medium">
            <Sparkles className="w-3.5 h-3.5 text-[#C7A96B]" /> Wedding Celebration & Registry
          </div>
          <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-light tracking-tight text-[#17253A] font-serif">
            Kevin <span className="text-[#C7A96B] italic font-normal">&</span> Abigail
          </h1>
          <p className="text-base sm:text-xl text-[#17253A]/80 italic font-serif max-w-lg mx-auto pt-1">
            Beginning our forever together
          </p>
          <div className="w-20 h-[1px] bg-[#C7A96B] mx-auto mt-6" />
        </div>
      </header>

      {/* SECTION 2: Personal Note */}
      <section className="max-w-4xl mx-auto px-6 sm:px-12 py-16 text-center space-y-6">
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-light text-[#17253A] font-serif italic">
          A Little Note From Us
        </h2>
        <div className="space-y-4 text-base sm:text-lg leading-relaxed text-[#20232A]/85 max-w-3xl mx-auto">
          <p>
            Having you celebrate our wedding with us means more than we can put into words. Your presence, your love, your prayers, and the memories we will make together are already more than enough of a gift to us.
          </p>
          <p>
            We have put together this registry simply because some of you may still want to give us something as we begin building our home and life together. If that is you, we have listed a few things that we would genuinely love and use.
          </p>
          <p className="font-medium text-[#17253A] font-serif italic text-lg sm:text-xl pt-2">
            There is absolutely no expectation to give us anything. Please do not feel obligated. Being there with us on our wedding day is more than enough.
          </p>
        </div>
      </section>

      {/* SECTION 3: Why the Registry Exists */}
      <section className="bg-white/60 border-y border-[#E4D6B8]/70 py-16 px-6 sm:px-12">
        <div className="max-w-4xl mx-auto text-center space-y-3">
          <h3 className="text-xs uppercase tracking-[0.25em] text-[#C7A96B] font-semibold">
            Our Intentions
          </h3>
          <h4 className="text-2xl sm:text-3xl md:text-4xl font-serif font-light text-[#17253A]">
            If You Would Like to Give Us Something
          </h4>
          <p className="text-base sm:text-lg text-[#20232A]/80 leading-relaxed pt-2 max-w-3xl mx-auto">
            We know that some of you may still want to give us a gift as we begin this new chapter together, and we are incredibly grateful for that. Rather than having you wonder what we might need, we have put together a small collection of things that we have chosen because they are meaningful, useful, or things we would genuinely love to have in our home.
          </p>
          <p className="text-xs sm:text-sm text-[#17253A]/70 italic pt-1">
            There is no obligation at all. This is simply here for anyone who would like to give us something.
          </p>
        </div>
      </section>

      {/* SECTION 4: Two-Column Information Section */}
      <section className="max-w-7xl mx-auto px-6 sm:px-12 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN: How the Registry Works */}
          <div className="lg:col-span-7 bg-white p-8 sm:p-10 rounded-3xl border border-[#E4D6B8] shadow-sm space-y-6">
            <div className="space-y-1.5 border-b border-[#E4D6B8]/60 pb-4">
              <span className="text-[11px] uppercase tracking-widest text-[#C7A96B] font-semibold">
                Guidance
              </span>
              <h3 className="text-2xl sm:text-3xl font-serif text-[#17253A] font-light">
                How the Registry Works
              </h3>
              <p className="text-xs sm:text-sm text-[#20232A]/70">
                To keep things simple and prevent duplicate gifts, please follow these steps:
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 rounded-full bg-[#17253A] text-[#F8F5EF] font-serif font-medium flex-shrink-0 flex items-center justify-center text-sm">
                  1
                </div>
                <div>
                  <h4 className="font-semibold text-sm sm:text-base text-[#17253A]">Choose a Gift</h4>
                  <p className="text-xs sm:text-sm text-[#20232A]/75 leading-relaxed mt-0.5">
                    Browse the things Kevin & Abigail have chosen for their new home and life together.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 rounded-full bg-[#17253A] text-[#F8F5EF] font-serif font-medium flex-shrink-0 flex items-center justify-center text-sm">
                  2
                </div>
                <div>
                  <h4 className="font-semibold text-sm sm:text-base text-[#17253A]">Purchase It</h4>
                  <p className="text-xs sm:text-sm text-[#20232A]/75 leading-relaxed mt-0.5">
                    Follow the direct store link or transfer any contribution amount toward group funds via UPI.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 rounded-full bg-[#17253A] text-[#F8F5EF] font-serif font-medium flex-shrink-0 flex items-center justify-center text-sm">
                  3
                </div>
                <div>
                  <h4 className="font-semibold text-sm sm:text-base text-[#17253A]">Mark as Purchased</h4>
                  <p className="text-xs sm:text-sm text-[#20232A]/75 leading-relaxed mt-0.5">
                    Click &quot;Mark as Purchased&quot; so other guests know it has already been taken care of. This helps prevent duplicate gifts.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Leave Us a Wedding Wish */}
          <div className="lg:col-span-5 bg-white p-8 sm:p-10 rounded-3xl border border-[#E4D6B8] shadow-sm space-y-6">
            <div className="space-y-1.5 border-b border-[#E4D6B8]/60 pb-4">
              <span className="text-[11px] uppercase tracking-widest text-[#C7A96B] font-semibold">
                Guestbook
              </span>
              <h3 className="text-2xl sm:text-3xl font-serif text-[#17253A] font-light">
                Leave Us a Wedding Wish
              </h3>
              <p className="text-xs sm:text-sm text-[#20232A]/75 leading-relaxed">
                Not able to give a gift? That is completely okay. We would love to hear from you anyway. Leave us a message, a wish for our marriage, or simply a few words for us to read and treasure after the wedding.
              </p>
            </div>

            {wishSubmitted ? (
              <div className="bg-[#F8F5EF] p-6 rounded-2xl border border-[#C7A96B]/40 space-y-2 text-center">
                <CheckCircle2 className="w-7 h-7 text-[#C7A96B] mx-auto" />
                <p className="font-serif text-[#17253A] font-medium text-base">Thank you!</p>
                <p className="text-xs text-[#20232A]/80">We look forward to reading your message.</p>
                <button
                  onClick={() => setWishSubmitted(false)}
                  className="mt-3 text-xs text-[#17253A] underline hover:text-[#C7A96B] transition font-medium"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSendWish} className="space-y-4 text-left">
                <div>
                  <label className="block text-xs font-medium text-[#17253A] mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Uncle David or Sarah"
                    value={wishName}
                    onChange={(e) => setWishName(e.target.value)}
                    className="w-full border border-[#E4D6B8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#17253A] mb-1">
                    Wedding Wish / Message *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Wishing you a lifetime filled with laughter, love, and joy..."
                    value={wishMessage}
                    onChange={(e) => setWishMessage(e.target.value)}
                    className="w-full border border-[#E4D6B8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingWish}
                  className="w-full bg-[#17253A] hover:bg-[#17253A]/90 text-[#F8F5EF] py-3 rounded-2xl text-xs font-medium transition flex items-center justify-center gap-2 shadow-sm border border-[#C7A96B]/30"
                >
                  {submittingWish ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5 text-[#C7A96B]" /> Send Wedding Wish
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 5: Registry Catalog */}
      <section className="max-w-7xl mx-auto px-6 sm:px-12 py-12">
        <div className="text-center space-y-2 mb-12">
          <h3 className="text-3xl sm:text-4xl md:text-5xl font-light font-serif text-[#17253A]">
            A Few Things For Our New Beginning
          </h3>
          <p className="text-base sm:text-lg text-[#17253A]/70 italic font-serif">
            Things we have chosen for the home and life we are building together.
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-[#C7A96B]" />
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-[#E4D6B8] rounded-3xl bg-white/40 p-8 max-w-md mx-auto">
            <Gift className="w-10 h-10 text-[#C7A96B] mx-auto mb-3" />
            <p className="font-serif text-[#17253A] text-base">Our registry collection is getting ready.</p>
            <p className="text-xs text-[#20232A]/60 mt-1">Please check back again soon.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {items.map((item) => {
              const percentFunded = item.is_group_gift
                ? Math.min(
                    100,
                    Math.round(
                      ((item.collected_amount || 0) / (item.target_amount || 1)) * 100
                    )
                  )
                : 0;

              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-3xl border border-[#E4D6B8] overflow-hidden shadow-sm flex flex-col justify-between transition-all duration-300 hover:shadow-md ${
                    item.is_purchased ? "opacity-60 bg-[#F8F5EF]" : ""
                  }`}
                >
                  <div>
                    {/* Item Image & Badges */}
                    <div className="h-60 bg-[#F8F5EF] relative overflow-hidden flex items-center justify-center">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="w-full h-full object-cover transition duration-500 hover:scale-105"
                        />
                      ) : (
                        <Gift className="w-12 h-12 text-[#C7A96B]/50" />
                      )}

                      {/* Admin Delete Action */}
                      {isAdmin && (
                        <button
                          onClick={() => handleDeleteItem(item.id)}
                          className="absolute top-3 left-3 bg-red-600 text-white p-2 rounded-full shadow hover:bg-red-700 transition"
                          title="Delete Item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Status Badges */}
                      {item.is_purchased && (
                        <span className="absolute top-3 right-3 bg-[#17253A] text-[#F8F5EF] text-[11px] font-medium px-3 py-1 rounded-full flex items-center gap-1 shadow-sm">
                          <Check className="w-3 h-3 text-[#C7A96B]" /> Purchased
                        </span>
                      )}
                      {item.is_group_gift && !item.is_purchased && (
                        <span className={`absolute top-3 ${isAdmin ? "left-12" : "left-3"} bg-[#17253A] text-white text-[11px] font-medium px-3 py-1 rounded-full flex items-center gap-1 shadow-sm`}>
                          <Users className="w-3 h-3 text-[#C7A96B]" /> Group Contribution
                        </span>
                      )}
                    </div>

                    {/* Content */}
                    <div className="p-6 sm:p-7">
                      <span className="text-[10px] uppercase tracking-widest font-semibold text-[#C7A96B] bg-[#17253A]/5 px-2.5 py-1 rounded-md">
                        {item.category || "Wedding Gift"}
                      </span>
                      <h3 className="font-serif text-lg sm:text-xl text-[#17253A] mt-3 line-clamp-2 leading-snug">
                        {item.title}
                      </h3>

                      {/* Group Fund Progress */}
                      {item.is_group_gift ? (
                        <div className="mt-4 pt-2 border-t border-[#E4D6B8]">
                          <div className="flex justify-between text-xs text-[#20232A]/80 mb-1.5 font-medium">
                            <span>₹{(item.collected_amount || 0).toLocaleString("en-IN")} contributed</span>
                            <span>₹{(item.target_amount || 0).toLocaleString("en-IN")} goal</span>
                          </div>
                          <div className="w-full bg-[#F8F5EF] rounded-full h-2 overflow-hidden border border-[#E4D6B8]">
                            <div
                              className="bg-[#C7A96B] h-2 rounded-full transition-all duration-700"
                              style={{ width: `${percentFunded}%` }}
                            />
                          </div>
                        </div>
                      ) : item.price ? (
                        <p className="text-base sm:text-lg font-semibold text-[#17253A] mt-3 font-sans">
                          ₹{item.price.toLocaleString("en-IN")}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-6 sm:p-7 pt-0 space-y-2 font-sans">
                    {item.is_purchased ? (
                      <button
                        disabled
                        className="w-full bg-[#F8F5EF] text-[#20232A]/50 py-3 rounded-2xl text-xs font-medium cursor-not-allowed border border-[#E4D6B8]"
                      >
                        Purchased • Thank You
                      </button>
                    ) : item.is_group_gift ? (
                      <button
                        onClick={() => setSelectedGroupItem(item)}
                        className="w-full bg-[#17253A] hover:bg-[#17253A]/90 text-[#F8F5EF] py-3 rounded-2xl text-xs font-medium transition flex items-center justify-center gap-2 shadow-sm border border-[#C7A96B]/30"
                      >
                        <Users className="w-3.5 h-3.5 text-[#C7A96B]" /> Contribute Any Amount
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        {item.product_url && (
                          <a
                            href={item.product_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 py-3 bg-[#F8F5EF] hover:bg-[#E4D6B8]/50 text-[#17253A] rounded-2xl text-xs font-medium transition flex items-center justify-center gap-1.5 border border-[#E4D6B8]"
                          >
                            Open Link <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => setPurchasingItem(item)}
                          className="flex-1 py-3 bg-[#17253A] hover:bg-[#17253A]/90 text-[#F8F5EF] rounded-2xl text-xs font-medium transition flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          Mark as Purchased
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 6: Standout "Presence Is Enough" Section */}
      <section className="bg-[#17253A] text-[#F8F5EF] py-20 px-6 sm:px-12 my-16 border-y border-[#C7A96B]/30">
        <div className="max-w-4xl mx-auto text-center space-y-5">
          <div className="w-10 h-10 rounded-full bg-[#C7A96B]/20 text-[#C7A96B] flex items-center justify-center mx-auto">
            <Heart className="w-5 h-5 fill-[#C7A96B]" />
          </div>
          <h3 className="text-3xl sm:text-4xl md:text-5xl font-serif font-light text-[#F8F5EF]">
            Your Presence Is More Than Enough
          </h3>
          <p className="text-base sm:text-lg text-[#F8F5EF]/90 leading-relaxed max-w-2xl mx-auto">
            More than anything, we are simply excited to celebrate this day with you. Having you there to share in our wedding, our joy, and the beginning of this new chapter means more to us than any gift could.
          </p>
          <p className="text-xs sm:text-sm text-[#C7A96B] italic font-serif">
            There is absolutely no expectation to give us anything. Please do not feel obligated. The registry is simply here as an option for anyone who genuinely wants to give us something.
          </p>
        </div>
      </section>

      {/* SECTION 7: Closing Section */}
      <footer className="border-t border-[#E4D6B8] pt-16 pb-12 px-6 sm:px-12 text-center space-y-6">
        <div className="max-w-xl mx-auto space-y-2">
          <h4 className="text-2xl sm:text-3xl font-serif text-[#17253A] italic font-light">Thank You</h4>
          <p className="text-sm sm:text-base text-[#20232A]/80 leading-relaxed">
            Whether you choose something from our registry, leave us a message, or simply celebrate with us on the day, thank you for being part of our story. We are so grateful to have you with us as we begin this next chapter.
          </p>
          <div className="pt-3 text-lg sm:text-xl font-serif font-medium text-[#17253A]">
            Kevin & Abigail
          </div>
        </div>

        <div className="pt-10 flex items-center justify-between max-w-7xl mx-auto text-[11px] text-[#20232A]/40 border-t border-[#E4D6B8]">
          <span>Celebrating Kevin & Abigail</span>
          {/* Subtle Couple Access Lock */}
          <button
            onClick={() => setShowPinModal(true)}
            className="text-[#20232A]/30 hover:text-[#17253A] transition p-1.5"
            title="Couple Access"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
        </div>
      </footer>

      {/* MODAL: MARK AS PURCHASED CONFIRMATION */}
      {purchasingItem && (
        <div className="fixed inset-0 bg-[#17253A]/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-[#E4D6B8]">
            <h3 className="text-xl font-serif text-[#17253A]">Mark as Purchased</h3>
            <p className="text-xs text-[#20232A]/70 mt-1 font-medium">{purchasingItem.title}</p>
            <p className="text-xs text-[#20232A]/80 mt-3 leading-relaxed">
              Once marked, other guests will see that this gift has already been taken care of.
            </p>

            <form onSubmit={handleConfirmPurchase} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#17253A] mb-1">
                  Your Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Aunt Sarah & Uncle Dave"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  className="w-full border border-[#E4D6B8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPurchasingItem(null);
                    setBuyerName("");
                  }}
                  className="px-4 py-2 border border-[#E4D6B8] rounded-xl text-xs text-[#20232A] hover:bg-[#F8F5EF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPurchase}
                  className="px-5 py-2 bg-[#17253A] text-[#F8F5EF] rounded-xl text-xs font-medium hover:bg-[#17253A]/90 transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submittingPurchase && <Loader2 className="w-4 h-4 animate-spin" />}
                  Confirm as Purchased
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: GROUP CONTRIBUTION */}
      {selectedGroupItem && (
        <div className="fixed inset-0 bg-[#17253A]/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-[#E4D6B8]">
            <h3 className="text-xl font-serif text-[#17253A]">Contribute to Group Gift</h3>
            <p className="text-xs text-[#20232A]/70 mt-1 font-medium">{selectedGroupItem.title}</p>

            <div className="mt-4 p-3.5 bg-[#F8F5EF] border border-[#E4D6B8] rounded-2xl text-xs space-y-2">
              <div className="flex items-center gap-2 font-medium text-[#17253A]">
                <QrCode className="w-4 h-4 text-[#C7A96B]" /> Transfer via UPI / GPay / PhonePe:
              </div>
              <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-[#E4D6B8]">
                <span className="font-mono text-[#17253A] font-medium select-all">
                  {COUPLE_UPI_ID}
                </span>
                <button
                  type="button"
                  onClick={copyUpiToClipboard}
                  className="flex items-center gap-1 text-[11px] font-semibold text-[#17253A] hover:text-[#C7A96B] bg-[#F8F5EF] px-2 py-1 rounded-lg border border-[#E4D6B8] transition"
                >
                  {copiedUpi ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> Copy
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[#20232A]/70 leading-relaxed">
                Send your contribution via UPI, then record your amount below so the registry progress updates.
              </p>
            </div>

            <form onSubmit={handleConfirmGroupContribution} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#17253A] mb-1">
                  Contribution Amount (₹ INR) *
                </label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 2000"
                  value={groupContributionAmount}
                  onChange={(e) => setGroupContributionAmount(e.target.value)}
                  className="w-full border border-[#E4D6B8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17253A] mb-1">
                  Your Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Aunt Sarah & Uncle Dave"
                  value={groupContributorName}
                  onChange={(e) => setGroupContributorName(e.target.value)}
                  className="w-full border border-[#E4D6B8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGroupItem(null);
                    setGroupContributorName("");
                    setGroupContributionAmount("");
                  }}
                  className="px-4 py-2 border border-[#E4D6B8] rounded-xl text-xs text-[#20232A] hover:bg-[#F8F5EF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingContribution}
                  className="px-5 py-2 bg-[#17253A] text-[#F8F5EF] rounded-xl text-xs font-medium hover:bg-[#17253A]/90 transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submittingContribution && <Loader2 className="w-4 h-4 animate-spin" />}
                  Confirm Contribution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: COUPLE PIN AUTH */}
      {showPinModal && (
        <div className="fixed inset-0 bg-[#17253A]/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xs w-full p-6 shadow-2xl text-center border border-[#E4D6B8]">
            <h3 className="text-lg font-serif font-medium text-[#17253A]">Couple Access</h3>
            <p className="text-xs text-[#20232A]/60 mt-1">Enter your 4-digit PIN</p>
            <input
              type="password"
              maxLength={6}
              placeholder="••••"
              value={enteredPin}
              onChange={(e) => setEnteredPin(e.target.value)}
              className="w-full text-center text-xl tracking-widest border border-[#E4D6B8] rounded-xl px-3 py-2 my-4 focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
            />
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPinModal(false);
                  setEnteredPin("");
                }}
                className="px-3 py-1.5 border border-[#E4D6B8] rounded-xl text-xs text-[#20232A]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (enteredPin === ADMIN_PIN) {
                    setIsAdmin(true);
                    setShowPinModal(false);
                    setEnteredPin("");
                    fetchReservations();
                  } else {
                    alert("Incorrect PIN");
                  }
                }}
                className="px-4 py-1.5 bg-[#17253A] text-[#F8F5EF] rounded-xl text-xs font-medium hover:bg-[#17253A]/90 transition"
              >
                Unlock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: COUPLE ACTIVITY & WISHES DASHBOARD */}
      {showReservationsModal && (
        <div className="fixed inset-0 bg-[#17253A]/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl max-h-[85vh] flex flex-col border border-[#E4D6B8]">
            <div className="flex items-center justify-between border-b border-[#E4D6B8] pb-4">
              <div>
                <h3 className="text-xl font-serif text-[#17253A] flex items-center gap-2">
                  <Heart className="w-5 h-5 text-[#C7A96B] fill-[#C7A96B]" /> Guest Activity & Wishes
                </h3>
                <p className="text-xs text-[#20232A]/70 mt-0.5">
                  Live contributions and personal wedding wishes from guests.
                </p>
              </div>
              <button
                onClick={() => setShowReservationsModal(false)}
                className="text-stone-400 hover:text-[#17253A] text-base font-medium"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto mt-4 space-y-3 flex-1 pr-1">
              {reservations.length === 0 ? (
                <div className="text-center py-16 text-[#20232A]/50 text-sm italic font-serif">
                  No activity recorded yet.
                </div>
              ) : (
                reservations.map((r) => {
                  const matchedItem = items.find((it) => it.id === r.item_id);
                  const isWishOnly = !r.item_id;

                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded-2xl border border-[#E4D6B8] bg-[#F8F5EF] flex flex-col gap-2 shadow-sm"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-semibold text-[#17253A] text-sm">{r.guest_name}</div>
                          {r.guest_email && (
                            <div className="text-xs text-[#20232A]/60 flex items-center gap-1 mt-0.5">
                              <Mail className="w-3 h-3 text-[#C7A96B]" /> {r.guest_email}
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          {isWishOnly ? (
                            <span className="text-xs text-[#C7A96B] bg-[#17253A] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 justify-end">
                              <MessageSquare className="w-3 h-3" /> Wedding Wish
                            </span>
                          ) : r.contribution_amount ? (
                            <span className="font-semibold text-[#17253A] text-xs bg-white border border-[#E4D6B8] px-2.5 py-1 rounded-full">
                              ₹{r.contribution_amount.toLocaleString("en-IN")}
                            </span>
                          ) : (
                            <span className="text-xs text-[#17253A] bg-white border border-[#E4D6B8] font-semibold px-2.5 py-1 rounded-full">
                              Gift Marked as Purchased
                            </span>
                          )}
                          <div className="text-[10px] text-[#20232A]/40 mt-1">
                            {new Date(r.created_at).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </div>
                      </div>

                      {matchedItem && (
                        <div className="text-xs text-[#20232A] bg-white p-2.5 rounded-xl border border-[#E4D6B8] flex items-center justify-between">
                          <span>
                            <span className="text-[#20232A]/60">Gift: </span>
                            <span className="font-medium">{matchedItem.title}</span>
                          </span>
                        </div>
                      )}

                      {r.guest_message && (
                        <div className="text-xs italic text-[#20232A]/90 bg-white p-3 rounded-xl border border-[#E4D6B8] font-serif">
                          &quot;{r.guest_message}&quot;
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-4 border-t border-[#E4D6B8] flex justify-end">
              <button
                onClick={() => setShowReservationsModal(false)}
                className="px-5 py-2 bg-[#17253A] text-[#F8F5EF] rounded-xl text-xs font-medium hover:bg-[#17253A]/90 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD ITEM */}
      {showAddModal && (
        <div className="fixed inset-0 bg-[#17253A]/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto border border-[#E4D6B8]">
            <h3 className="text-xl font-serif text-[#17253A] mb-4">
              Add Gift to Registry
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#17253A] mb-1">
                  Product Link (URL)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://amazon.in/... or any store"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    className="flex-1 border border-[#E4D6B8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                  />
                  <button
                    type="button"
                    onClick={handleScrape}
                    disabled={scraping || !urlInput}
                    className="bg-[#17253A] hover:bg-[#17253A]/90 text-[#F8F5EF] text-xs px-3 py-2 rounded-xl font-medium transition disabled:opacity-50"
                  >
                    {scraping ? <Loader2 className="w-4 h-4 animate-spin" /> : "Auto-fill"}
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddItem} className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-[#17253A] mb-1">
                    Item Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full border border-[#E4D6B8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#17253A] mb-1">
                      Price / Target (₹ INR)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 15000"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full border border-[#E4D6B8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17253A] mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full border border-[#E4D6B8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                    >
                      <option value="Home & Living">Home & Living</option>
                      <option value="Kitchen & Dining">Kitchen & Dining</option>
                      <option value="Travel & Honeymoon">Travel & Honeymoon</option>
                      <option value="Experiences">Experiences</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#17253A] mb-1">
                    Image Link (URL)
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="w-full border border-[#E4D6B8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#17253A] bg-[#F8F5EF]"
                  />
                </div>

                {/* Group Gifting Toggle */}
                <div className="flex items-center gap-2 p-3 bg-[#F8F5EF] border border-[#E4D6B8] rounded-xl">
                  <input
                    type="checkbox"
                    id="groupGiftToggle"
                    checked={isGroupGift}
                    onChange={(e) => setIsGroupGift(e.target.checked)}
                    className="rounded border-[#E4D6B8] text-[#17253A] focus:ring-[#17253A] w-4 h-4"
                  />
                  <label htmlFor="groupGiftToggle" className="text-xs text-[#17253A] font-medium cursor-pointer">
                    Enable Group Contribution (Allows pooling toward a goal)
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 border border-[#E4D6B8] rounded-xl text-xs text-[#20232A] hover:bg-[#F8F5EF]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-[#17253A] text-[#F8F5EF] rounded-xl text-xs font-medium hover:bg-[#17253A]/90 transition disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Save Item
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}