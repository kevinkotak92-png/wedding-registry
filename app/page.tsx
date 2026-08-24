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
  Clock,
  QrCode,
  Lock,
  Trash2,
  ClipboardList,
  Heart,
  Copy,
  Mail,
  ArrowRight,
  ShieldCheck,
  HelpCircle,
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
  item_id: string;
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

  // Discreet Admin Mode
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

  // Guest Reservation Modal state
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestMessage, setGuestMessage] = useState("");
  const [contributionAmount, setContributionAmount] = useState("");
  const [reserving, setReserving] = useState(false);

  useEffect(() => {
    fetchItems();
    fetchReservations();

    const channel = supabase
      .channel("realtime-items")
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

    return () => {
      supabase.removeChannel(channel);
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
      alert("Could not automatically retrieve details. Please fill them manually below!");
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
      alert("Error saving gift: " + error.message);
    }
    setSaving(false);
  }

  async function handleDeleteItem(id: string) {
    if (!confirm("Are you sure you want to remove this item?")) return;
    const { error } = await supabase.from("items").delete().eq("id", id);
    if (!error) setItems((prev) => prev.filter((item) => item.id !== id));
  }

  function isItemLocked(item: Item): boolean {
    if (!item.reserved_until) return false;
    return new Date(item.reserved_until).getTime() > Date.now();
  }

  async function handleOpenReserveModal(item: Item) {
    setSelectedItem(item);
    if (!item.is_group_gift) {
      const lockTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      await supabase
        .from("items")
        .update({ reserved_until: lockTime })
        .eq("id", item.id);
    }
  }

  async function handleCancelModal() {
    if (selectedItem && !selectedItem.is_group_gift && !selectedItem.is_purchased) {
      await supabase
        .from("items")
        .update({ reserved_until: null })
        .eq("id", selectedItem.id);
    }
    setSelectedItem(null);
    setGuestName("");
    setGuestEmail("");
    setGuestMessage("");
    setContributionAmount("");
  }

  async function handleReserveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem || !guestName) return;
    setReserving(true);

    const amount = contributionAmount ? parseFloat(contributionAmount) : null;

    await supabase.from("reservations").insert([
      {
        item_id: selectedItem.id,
        guest_name: guestName,
        guest_email: guestEmail || null,
        guest_message: guestMessage || null,
        contribution_amount: amount,
      },
    ]);

    if (selectedItem.is_group_gift && amount) {
      const newCollected = (selectedItem.collected_amount || 0) + amount;
      const isFullyFunded = newCollected >= selectedItem.target_amount;
      await supabase
        .from("items")
        .update({
          collected_amount: newCollected,
          is_purchased: isFullyFunded,
        })
        .eq("id", selectedItem.id);
    } else {
      await supabase
        .from("items")
        .update({
          is_purchased: true,
          reserved_until: null,
        })
        .eq("id", selectedItem.id);
    }

    setReserving(false);
    setSelectedItem(null);
    setGuestName("");
    setGuestEmail("");
    setGuestMessage("");
    setContributionAmount("");
    fetchItems();
    fetchReservations();
  }

  function copyUpiToClipboard() {
    navigator.clipboard.writeText(COUPLE_UPI_ID);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2500);
  }

  return (
    <main className="min-h-screen bg-[#FBF5F3] text-[#332629] font-serif antialiased selection:bg-[#C99A9D]/30 selection:text-[#8E4B55]">
      {/* Top Floating Couple Navigation (Hidden unless unlocked) */}
      {isAdmin && (
        <div className="fixed top-4 right-4 z-50 bg-[#332629]/90 text-white backdrop-blur-md px-4 py-2 rounded-full shadow-lg flex items-center gap-3 border border-[#B99A72]/30 font-sans text-xs">
          <span className="flex items-center gap-1 text-[#B99A72] font-medium">
            <ShieldCheck className="w-3.5 h-3.5" /> Couple Mode
          </span>
          <button
            onClick={() => {
              fetchReservations();
              setShowReservationsModal(true);
            }}
            className="hover:text-[#C99A9D] transition flex items-center gap-1 font-medium"
          >
            <ClipboardList className="w-3.5 h-3.5" /> Activity ({reservations.length})
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="hover:text-[#C99A9D] transition flex items-center gap-1 font-medium"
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
      <header className="relative pt-24 pb-20 px-6 text-center overflow-hidden border-b border-[#C99A9D]/30">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center justify-center gap-2 text-xs uppercase tracking-[0.3em] text-[#8E4B55] font-sans font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-[#B99A72]" /> Wedding Registry & Blessings
          </div>
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-light tracking-tight text-[#332629] font-serif">
            Kevin <span className="italic text-[#8E4B55] font-normal">&</span> Abigail
          </h1>
          <p className="text-base sm:text-lg text-[#8E4B55] italic font-serif max-w-md mx-auto pt-1">
            Beginning our forever together
          </p>
          <div className="w-16 h-[1px] bg-[#B99A72]/60 mx-auto mt-6" />
        </div>
      </header>

      {/* SECTION 2: Welcome / Personal Note */}
      <section className="max-w-2xl mx-auto px-6 py-16 text-center space-y-6">
        <h2 className="text-2xl sm:text-3xl font-light text-[#8E4B55] italic">
          A Little Note From Us
        </h2>
        <div className="space-y-4 text-sm sm:text-base leading-relaxed text-[#332629]/90 font-sans font-normal">
          <p>
            Having you celebrate our wedding with us means more than we can put into words. Your presence, your love, your prayers, and the memories we will create together are already more than enough of a gift to us.
          </p>
          <p>
            We have put together this registry simply because some of you have kindly asked what we might need as we begin building our home and life together.
          </p>
          <p className="font-medium text-[#8E4B55] italic font-serif text-base sm:text-lg pt-2">
            There is absolutely no expectation to gift us anything. Please do not feel obligated in any way — having you with us on our wedding day is everything.
          </p>
        </div>
      </section>

      {/* SECTION 3: Why the Registry Exists */}
      <section className="bg-white/50 border-y border-[#C99A9D]/20 py-14 px-6">
        <div className="max-w-2xl mx-auto text-center space-y-3 font-sans">
          <h3 className="text-xs uppercase tracking-[0.25em] text-[#8E4B55] font-semibold">
            Our Intentions
          </h3>
          <h4 className="text-2xl sm:text-3xl font-serif font-light text-[#332629]">
            If You Would Like to Give Us Something
          </h4>
          <p className="text-sm sm:text-base text-[#332629]/80 leading-relaxed pt-2">
            Rather than having you wonder what we might need, we have gathered a small collection of items and experiences that we have chosen with care — things that will help us build our new home or create lasting memories as newlyweds.
          </p>
        </div>
      </section>

      {/* SECTION 4: How the Registry Works (Preventing Duplicate Gifts) */}
      <section className="max-w-4xl mx-auto px-6 py-16">
        <div className="text-center space-y-2 mb-10 font-sans">
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-[#B99A72] font-semibold">
            <HelpCircle className="w-3.5 h-3.5" /> Thoughtful Gifting
          </div>
          <h3 className="text-2xl sm:text-3xl font-serif text-[#332629] font-light">
            How the Registry Works
          </h3>
          <p className="text-xs sm:text-sm text-[#332629]/70 max-w-md mx-auto">
            To make sure things stay simple and to help us avoid duplicate gifts, please follow these three gentle steps:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-sans">
          <div className="bg-white/80 p-6 rounded-2xl border border-[#C99A9D]/30 space-y-2.5 shadow-sm text-center">
            <div className="w-8 h-8 rounded-full bg-[#8E4B55]/10 text-[#8E4B55] font-serif font-medium flex items-center justify-center mx-auto text-sm">
              1
            </div>
            <h4 className="font-semibold text-sm text-[#332629]">Choose Something You Love</h4>
            <p className="text-xs text-[#332629]/75 leading-relaxed">
              Browse the curated items and group contributions we’ve chosen for our new beginning.
            </p>
          </div>

          <div className="bg-white/80 p-6 rounded-2xl border border-[#C99A9D]/30 space-y-2.5 shadow-sm text-center">
            <div className="w-8 h-8 rounded-full bg-[#8E4B55]/10 text-[#8E4B55] font-serif font-medium flex items-center justify-center mx-auto text-sm">
              2
            </div>
            <h4 className="font-semibold text-sm text-[#332629]">Contribute or Purchase</h4>
            <p className="text-xs text-[#332629]/75 leading-relaxed">
              Open the direct store link or transfer any custom amount toward group funds via UPI.
            </p>
          </div>

          <div className="bg-white/80 p-6 rounded-2xl border border-[#C99A9D]/30 space-y-2.5 shadow-sm text-center">
            <div className="w-8 h-8 rounded-full bg-[#8E4B55]/10 text-[#8E4B55] font-serif font-medium flex items-center justify-center mx-auto text-sm">
              3
            </div>
            <h4 className="font-semibold text-sm text-[#332629]">Mark It as Purchased</h4>
            <p className="text-xs text-[#332629]/75 leading-relaxed">
              Click “Gift This Item” to reserve it and leave a wedding wish so others know it is fulfilled.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 5: Registry Catalog */}
      <section className="max-w-6xl mx-auto px-6 py-12">
        <div className="text-center space-y-2 mb-12">
          <h3 className="text-3xl sm:text-4xl font-light font-serif text-[#332629]">
            A Few Things For Our New Beginning
          </h3>
          <p className="text-sm sm:text-base text-[#8E4B55] italic font-serif">
            Things we have chosen for the home and life we are building together.
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-[#8E4B55]" />
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-[#C99A9D]/40 rounded-3xl bg-white/40 p-8 max-w-md mx-auto">
            <Gift className="w-10 h-10 text-[#C99A9D] mx-auto mb-3" />
            <p className="font-serif text-[#332629] text-base">Our registry collection is getting ready.</p>
            <p className="text-xs text-[#332629]/60 font-sans mt-1">Please check back again soon!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {items.map((item) => {
              const locked = isItemLocked(item);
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
                  className={`bg-white rounded-3xl border border-[#C99A9D]/30 overflow-hidden shadow-sm flex flex-col justify-between transition-all duration-300 hover:shadow-md ${
                    item.is_purchased ? "opacity-60 bg-[#FBF5F3]/80" : ""
                  }`}
                >
                  <div>
                    {/* Item Image & Badges */}
                    <div className="h-56 bg-[#FBF5F3] relative overflow-hidden flex items-center justify-center">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="w-full h-full object-cover transition duration-500 hover:scale-105"
                        />
                      ) : (
                        <Gift className="w-12 h-12 text-[#C99A9D]/50" />
                      )}

                      {/* Admin Delete Action */}
                      {isAdmin && (
                        <button
                          onClick={() => handleDeleteItem(item.id)}
                          className="absolute top-3 left-3 bg-[#8E4B55] text-white p-2 rounded-full shadow hover:bg-[#332629] transition"
                          title="Delete Item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Status Badges */}
                      {item.is_purchased && (
                        <span className="absolute top-3 right-3 bg-[#8E4B55] text-white text-[11px] font-sans font-medium px-3 py-1 rounded-full flex items-center gap-1 shadow-sm">
                          <Check className="w-3 h-3 text-[#B99A72]" /> Fulfilled
                        </span>
                      )}
                      {!item.is_purchased && locked && (
                        <span className="absolute top-3 right-3 bg-[#B99A72] text-[#332629] text-[11px] font-sans font-medium px-3 py-1 rounded-full flex items-center gap-1 shadow-sm">
                          <Clock className="w-3 h-3" /> In a guest cart
                        </span>
                      )}
                      {item.is_group_gift && !item.is_purchased && (
                        <span className={`absolute top-3 ${isAdmin ? "left-12" : "left-3"} bg-[#332629] text-white text-[11px] font-sans font-medium px-3 py-1 rounded-full flex items-center gap-1 shadow-sm`}>
                          <Users className="w-3 h-3 text-[#C99A9D]" /> Group Fund
                        </span>
                      )}
                    </div>

                    {/* Content */}
                    <div className="p-6 font-sans">
                      <span className="text-[10px] uppercase tracking-widest font-semibold text-[#8E4B55] bg-[#8E4B55]/10 px-2.5 py-1 rounded-md">
                        {item.category || "Wedding Gift"}
                      </span>
                      <h3 className="font-serif text-lg text-[#332629] mt-3 line-clamp-2 leading-snug">
                        {item.title}
                      </h3>

                      {/* Group Fund Progress */}
                      {item.is_group_gift ? (
                        <div className="mt-4 pt-2 border-t border-[#C99A9D]/20">
                          <div className="flex justify-between text-xs text-[#332629]/80 mb-1.5 font-medium">
                            <span>₹{(item.collected_amount || 0).toLocaleString("en-IN")} contributed</span>
                            <span>₹{(item.target_amount || 0).toLocaleString("en-IN")} goal</span>
                          </div>
                          <div className="w-full bg-[#FBF5F3] rounded-full h-2 overflow-hidden border border-[#C99A9D]/20">
                            <div
                              className="bg-[#8E4B55] h-2 rounded-full transition-all duration-700"
                              style={{ width: `${percentFunded}%` }}
                            />
                          </div>
                        </div>
                      ) : item.price ? (
                        <p className="text-base font-semibold text-[#8E4B55] mt-3 font-sans">
                          ₹{item.price.toLocaleString("en-IN")}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-6 pt-0 font-sans">
                    {item.is_purchased ? (
                      <button
                        disabled
                        className="w-full bg-[#FBF5F3] text-[#332629]/40 py-3 rounded-2xl text-xs font-medium cursor-not-allowed border border-[#C99A9D]/20"
                      >
                        Gift Taken • Thank You!
                      </button>
                    ) : item.is_group_gift ? (
                      <button
                        onClick={() => handleOpenReserveModal(item)}
                        className="w-full bg-[#8E4B55] hover:bg-[#332629] text-white py-3 rounded-2xl text-xs font-medium transition flex items-center justify-center gap-2 shadow-sm"
                      >
                        <Users className="w-3.5 h-3.5" /> Contribute Any Amount
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenReserveModal(item)}
                        disabled={locked}
                        className={`w-full py-3 rounded-2xl text-xs font-medium transition flex items-center justify-center gap-2 shadow-sm ${
                          locked
                            ? "bg-[#B99A72]/20 text-[#332629] cursor-not-allowed"
                            : "bg-[#332629] hover:bg-[#8E4B55] text-white"
                        }`}
                      >
                        {locked ? "Currently Being Reserved" : "Gift This Item"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 6: Standout "Presence Is Enough" Reassurance */}
      <section className="max-w-3xl mx-auto px-6 py-16">
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-[#B99A72]/40 text-center shadow-sm relative overflow-hidden space-y-4">
          <div className="w-10 h-10 rounded-full bg-[#8E4B55]/10 text-[#8E4B55] flex items-center justify-center mx-auto mb-2">
            <Heart className="w-5 h-5 fill-[#8E4B55]" />
          </div>
          <h3 className="text-2xl sm:text-3xl font-serif text-[#332629] font-light">
            Truly, Your Presence Is Enough
          </h3>
          <p className="text-sm sm:text-base text-[#332629]/85 leading-relaxed font-sans max-w-xl mx-auto">
            Please know that there is absolutely no expectation for you to give us a gift. We mean this sincerely — celebrating with us, sharing in our joy, and having you there on our wedding day is more than enough.
          </p>
          <p className="text-xs sm:text-sm text-[#8E4B55] italic font-serif">
            This registry is simply here as a gentle option for anyone who would genuinely like to contribute to our new journey.
          </p>
        </div>
      </section>

      {/* SECTION 7: Closing Section & Subtle Couple Lock */}
      <footer className="border-t border-[#C99A9D]/30 pt-16 pb-12 px-6 text-center space-y-6">
        <div className="max-w-md mx-auto space-y-2">
          <h4 className="text-xl sm:text-2xl font-serif text-[#8E4B55] italic">With Love & Gratitude</h4>
          <p className="text-xs sm:text-sm text-[#332629]/80 font-sans leading-relaxed">
            Whether you choose something from our registry or simply show up to celebrate with us, thank you from the bottom of our hearts.
          </p>
          <div className="pt-2 text-base sm:text-lg font-serif font-medium text-[#332629]">
            Kevin & Abigail
          </div>
        </div>

        <div className="pt-8 flex items-center justify-between max-w-5xl mx-auto text-[11px] text-[#332629]/40 font-sans border-t border-[#C99A9D]/20">
          <span>Celebrating Kevin & Abigail</span>
          {/* Discreet Couple Access Lock */}
          <button
            onClick={() => setShowPinModal(true)}
            className="text-[#332629]/30 hover:text-[#8E4B55] transition p-1.5"
            title="Couple Admin Access"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
        </div>
      </footer>

      {/* PIN AUTH MODAL */}
      {showPinModal && (
        <div className="fixed inset-0 bg-[#332629]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xs w-full p-6 shadow-2xl text-center border border-[#C99A9D]/40 font-sans">
            <h3 className="text-lg font-serif font-medium text-[#332629]">Couple Access</h3>
            <p className="text-xs text-[#332629]/60 mt-1">Enter your 4-digit PIN</p>
            <input
              type="password"
              maxLength={6}
              placeholder="••••"
              value={enteredPin}
              onChange={(e) => setEnteredPin(e.target.value)}
              className="w-full text-center text-xl tracking-widest border border-[#C99A9D]/50 rounded-xl px-3 py-2 my-4 focus:outline-none focus:ring-2 focus:ring-[#8E4B55]"
            />
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPinModal(false);
                  setEnteredPin("");
                }}
                className="px-3 py-1.5 border border-[#C99A9D]/50 rounded-xl text-xs text-[#332629]"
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
                className="px-4 py-1.5 bg-[#8E4B55] text-white rounded-xl text-xs font-medium hover:bg-[#332629] transition"
              >
                Unlock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COUPLE GUEST ACTIVITY & WISHES MODAL */}
      {showReservationsModal && (
        <div className="fixed inset-0 bg-[#332629]/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl max-h-[85vh] flex flex-col font-sans border border-[#B99A72]/30">
            <div className="flex items-center justify-between border-b border-[#C99A9D]/30 pb-4">
              <div>
                <h3 className="text-xl font-serif text-[#332629] flex items-center gap-2">
                  <Heart className="w-5 h-5 text-[#8E4B55] fill-[#8E4B55]" /> Guest Activity & Wishes
                </h3>
                <p className="text-xs text-[#332629]/70 mt-0.5">
                  Contributions and personal messages received from your guests.
                </p>
              </div>
              <button
                onClick={() => setShowReservationsModal(false)}
                className="text-stone-400 hover:text-[#332629] text-base font-medium"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto mt-4 space-y-3 flex-1 pr-1">
              {reservations.length === 0 ? (
                <div className="text-center py-16 text-[#332629]/50 text-sm italic font-serif">
                  No guest contributions or wishes recorded yet.
                </div>
              ) : (
                reservations.map((r) => {
                  const matchedItem = items.find((it) => it.id === r.item_id);
                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded-2xl border border-[#C99A9D]/30 bg-[#FBF5F3] flex flex-col gap-2 shadow-sm"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-semibold text-[#332629] text-sm">{r.guest_name}</div>
                          {r.guest_email && (
                            <div className="text-xs text-[#332629]/60 flex items-center gap-1 mt-0.5">
                              <Mail className="w-3 h-3 text-[#8E4B55]" /> {r.guest_email}
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          {r.contribution_amount ? (
                            <span className="font-semibold text-[#8E4B55] text-xs bg-white border border-[#C99A9D]/40 px-2.5 py-1 rounded-full">
                              ₹{r.contribution_amount.toLocaleString("en-IN")}
                            </span>
                          ) : (
                            <span className="text-xs text-[#8E4B55] bg-white border border-[#C99A9D]/40 font-semibold px-2.5 py-1 rounded-full">
                              Full Item
                            </span>
                          )}
                          <div className="text-[10px] text-[#332629]/40 mt-1">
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

                      <div className="text-xs text-[#332629] bg-white p-2.5 rounded-xl border border-[#C99A9D]/20 flex items-center justify-between">
                        <span>
                          <span className="text-[#332629]/60">Item: </span>
                          <span className="font-medium">{matchedItem ? matchedItem.title : "Registry Gift"}</span>
                        </span>
                        {matchedItem?.product_url && (
                          <a
                            href={matchedItem.product_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#8E4B55] hover:text-[#332629]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      {r.guest_message && (
                        <div className="text-xs italic text-[#332629]/90 bg-[#8E4B55]/5 p-3 rounded-xl border border-[#8E4B55]/10 font-serif">
                          "{r.guest_message}"
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-4 border-t border-[#C99A9D]/30 flex justify-end">
              <button
                onClick={() => setShowReservationsModal(false)}
                className="px-5 py-2 bg-[#8E4B55] text-white rounded-xl text-xs font-medium hover:bg-[#332629] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD ITEM MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-[#332629]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto font-sans border border-[#C99A9D]/40">
            <h3 className="text-xl font-serif text-[#332629] mb-4">
              Add Gift to Registry
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#332629]/70 mb-1">
                  Product Link (URL)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://amazon.in/... or any store"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    className="flex-1 border border-[#C99A9D]/40 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8E4B55]"
                  />
                  <button
                    type="button"
                    onClick={handleScrape}
                    disabled={scraping || !urlInput}
                    className="bg-[#FBF5F3] hover:bg-[#8E4B55]/10 text-[#8E4B55] text-xs px-3 py-2 rounded-xl font-medium transition disabled:opacity-50 border border-[#C99A9D]/30"
                  >
                    {scraping ? <Loader2 className="w-4 h-4 animate-spin" /> : "Auto-fill"}
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddItem} className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-[#332629]/70 mb-1">
                    Item Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full border border-[#C99A9D]/40 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8E4B55]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#332629]/70 mb-1">
                      Price / Target (₹ INR)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 15000"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full border border-[#C99A9D]/40 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8E4B55]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#332629]/70 mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full border border-[#C99A9D]/40 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8E4B55] bg-white"
                    >
                      <option value="Home & Living">Home & Living</option>
                      <option value="Kitchen & Dining">Kitchen & Dining</option>
                      <option value="Travel & Honeymoon">Travel & Honeymoon</option>
                      <option value="Experiences">Experiences</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#332629]/70 mb-1">
                    Image Link (URL)
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="w-full border border-[#C99A9D]/40 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8E4B55]"
                  />
                </div>

                {/* Group Gifting Toggle */}
                <div className="flex items-center gap-2 p-3 bg-[#FBF5F3] border border-[#C99A9D]/30 rounded-xl">
                  <input
                    type="checkbox"
                    id="groupGiftToggle"
                    checked={isGroupGift}
                    onChange={(e) => setIsGroupGift(e.target.checked)}
                    className="rounded border-[#C99A9D] text-[#8E4B55] focus:ring-[#8E4B55] w-4 h-4"
                  />
                  <label htmlFor="groupGiftToggle" className="text-xs text-[#332629] font-medium cursor-pointer">
                    Enable Group Gifting (Allows guests to pool money toward a goal)
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 border border-[#C99A9D]/40 rounded-xl text-xs text-[#332629] hover:bg-[#FBF5F3]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-[#8E4B55] text-white rounded-xl text-xs font-medium hover:bg-[#332629] transition disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Save Gift
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* GUEST CONTRIBUTION & RESERVATION MODAL */}
      {selectedItem && (
        <div className="fixed inset-0 bg-[#332629]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl font-sans border border-[#B99A72]/30">
            <h3 className="text-xl font-serif text-[#332629]">
              {selectedItem.is_group_gift ? "Contribute to Group Fund" : "Gift This Item"}
            </h3>
            <p className="text-[#8E4B55] text-xs font-medium mt-1">{selectedItem.title}</p>

            {/* UPI or Store Direct Link */}
            {selectedItem.is_group_gift ? (
              <div className="mt-4 p-3.5 bg-[#FBF5F3] border border-[#C99A9D]/40 rounded-2xl text-xs text-[#332629] space-y-2">
                <div className="flex items-center gap-2 font-medium text-[#8E4B55]">
                  <QrCode className="w-4 h-4 text-[#8E4B55]" /> Transfer via UPI / GPay / PhonePe:
                </div>
                <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-[#C99A9D]/30">
                  <span className="font-mono text-[#332629] font-medium select-all">
                    {COUPLE_UPI_ID}
                  </span>
                  <button
                    type="button"
                    onClick={copyUpiToClipboard}
                    className="flex items-center gap-1 text-[11px] font-semibold text-[#8E4B55] hover:text-[#332629] bg-[#FBF5F3] px-2 py-1 rounded-lg border border-[#C99A9D]/30 transition"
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
                <p className="text-[11px] text-[#332629]/70 leading-relaxed">
                  Send your contribution directly to Kevin & Abigail, then confirm your name and blessing below!
                </p>
              </div>
            ) : (
              <a
                href={selectedItem.product_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center justify-center gap-2 w-full py-2.5 bg-[#FBF5F3] text-[#8E4B55] border border-[#C99A9D]/40 rounded-xl text-xs font-semibold hover:bg-[#8E4B55] hover:text-white transition"
              >
                Open Store Website <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}

            <form onSubmit={handleReserveSubmit} className="mt-4 space-y-3">
              {selectedItem.is_group_gift && (
                <div>
                  <label className="block text-xs font-medium text-[#332629]/70 mb-1">
                    Your Contribution Amount (₹ INR) *
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 2500"
                    value={contributionAmount}
                    onChange={(e) => setContributionAmount(e.target.value)}
                    className="w-full border border-[#C99A9D]/40 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8E4B55]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#332629]/70 mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Aunt Sarah & Uncle Dave"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full border border-[#C99A9D]/40 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8E4B55]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#332629]/70 mb-1">
                  Your Email (Optional, for our thank-you note)
                </label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="w-full border border-[#C99A9D]/40 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8E4B55]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#332629]/70 mb-1">
                  Wedding Message & Blessings
                </label>
                <textarea
                  rows={2}
                  placeholder="Wishing you both a lifetime of happiness and love!"
                  value={guestMessage}
                  onChange={(e) => setGuestMessage(e.target.value)}
                  className="w-full border border-[#C99A9D]/40 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8E4B55]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCancelModal}
                  className="px-4 py-2 border border-[#C99A9D]/40 rounded-xl text-xs text-[#332629] hover:bg-[#FBF5F3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reserving}
                  className="px-5 py-2 bg-[#8E4B55] text-white rounded-xl text-xs font-medium hover:bg-[#332629] transition disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  {reserving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {selectedItem.is_group_gift ? "Confirm Contribution" : "Mark as Gifted"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}