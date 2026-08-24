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
  const [category, setCategory] = useState("Home");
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
      alert("Could not fetch automatically. You can fill the details manually below!");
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
    if (!confirm("Are you sure you want to remove this gift?")) return;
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
    <main className="min-h-screen bg-stone-50 text-stone-900 pb-20 font-sans flex flex-col justify-between">
      <div>
        {/* Top Header */}
        <header className="border-b border-stone-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-600" />
            <h1 className="font-serif text-xl tracking-wide font-medium text-stone-800">
              Our Wedding Registry
            </h1>
          </div>

          {isAdmin ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  fetchReservations();
                  setShowReservationsModal(true);
                }}
                className="flex items-center gap-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs px-3.5 py-2 rounded-full transition shadow-sm font-medium"
              >
                <ClipboardList className="w-4 h-4" /> Guest Activity ({reservations.length})
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-xs px-3.5 py-2 rounded-full transition font-medium"
              >
                <Plus className="w-4 h-4" /> Add Item
              </button>
              <button
                onClick={() => setIsAdmin(false)}
                className="text-xs text-stone-500 hover:text-stone-800 underline ml-1"
              >
                Exit
              </button>
            </div>
          ) : (
            <div className="text-xs font-serif italic text-stone-400">
              With Love & Gratitude
            </div>
          )}
        </header>

        {/* Intro Hero */}
        <div className="max-w-3xl mx-auto text-center px-6 pt-12 pb-8">
          <h2 className="text-3xl sm:text-4xl font-serif text-stone-800 font-normal">
            Celebrate With Us
          </h2>
          <p className="mt-3 text-stone-600 max-w-lg mx-auto leading-relaxed text-sm sm:text-base">
            Your presence, love, and blessings mean everything to us. As we start our new life together, we have curated a few meaningful items and group funds below.
          </p>
        </div>

        {/* Registry Items Grid */}
        <div className="max-w-6xl mx-auto px-6">
          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-stone-400" />
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-20 border-2 border-dashed border-stone-200 rounded-2xl bg-white/60 p-8">
              <Gift className="w-12 h-12 text-stone-300 mx-auto mb-3" />
              <p className="text-stone-600 font-medium">No items in the registry yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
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
                    className={`bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm flex flex-col justify-between transition hover:shadow-md ${
                      item.is_purchased ? "opacity-60 bg-stone-100" : ""
                    }`}
                  >
                    <div>
                      <div className="h-52 bg-stone-100 relative overflow-hidden flex items-center justify-center">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Gift className="w-10 h-10 text-stone-300" />
                        )}

                        {/* Admin Delete Button */}
                        {isAdmin && (
                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            className="absolute top-3 left-3 bg-red-600 hover:bg-red-700 text-white p-2 rounded-full shadow transition"
                            title="Delete Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Badges */}
                        {item.is_purchased && (
                          <span className="absolute top-3 right-3 bg-emerald-600 text-white text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                            <Check className="w-3 h-3" /> Gifted
                          </span>
                        )}
                        {!item.is_purchased && locked && (
                          <span className="absolute top-3 right-3 bg-amber-600 text-white text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                            <Clock className="w-3 h-3" /> In a cart
                          </span>
                        )}
                        {item.is_group_gift && !item.is_purchased && (
                          <span className={`absolute top-3 ${isAdmin ? "left-12" : "left-3"} bg-indigo-600 text-white text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm`}>
                            <Users className="w-3 h-3" /> Group Gift
                          </span>
                        )}
                      </div>

                      <div className="p-5">
                        <span className="text-xs uppercase tracking-wider font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                          {item.category}
                        </span>
                        <h3 className="font-medium text-stone-800 text-base mt-2 line-clamp-2">
                          {item.title}
                        </h3>

                        {/* Group Gift Progress */}
                        {item.is_group_gift ? (
                          <div className="mt-3">
                            <div className="flex justify-between text-xs font-medium text-stone-600 mb-1">
                              <span>₹{(item.collected_amount || 0).toLocaleString("en-IN")} raised</span>
                              <span>₹{(item.target_amount || 0).toLocaleString("en-IN")} target</span>
                            </div>
                            <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                              <div
                                className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
                                style={{ width: `${percentFunded}%` }}
                              />
                            </div>
                          </div>
                        ) : item.price ? (
                          <p className="text-lg font-semibold text-stone-900 mt-2">
                            ₹{item.price.toLocaleString("en-IN")}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="p-5 pt-0">
                      {item.is_purchased ? (
                        <button
                          disabled
                          className="w-full bg-stone-200 text-stone-500 py-2.5 rounded-xl text-sm font-medium cursor-not-allowed"
                        >
                          Already Gifted
                        </button>
                      ) : item.is_group_gift ? (
                        <button
                          onClick={() => handleOpenReserveModal(item)}
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl text-sm font-medium transition flex items-center justify-center gap-1.5"
                        >
                          <Users className="w-4 h-4" /> Contribute Any Amount
                        </button>
                      ) : (
                        <button
                          onClick={() => handleOpenReserveModal(item)}
                          disabled={locked}
                          className={`w-full py-2.5 rounded-xl text-sm font-medium transition flex items-center justify-center gap-1.5 ${
                            locked
                              ? "bg-amber-100 text-amber-800 cursor-not-allowed"
                              : "bg-stone-900 hover:bg-stone-800 text-white"
                          }`}
                        >
                          {locked ? "In Someone's Cart" : "Gift This Item"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Discreet Footer Lock for Couple Login */}
      <footer className="max-w-6xl mx-auto w-full px-6 pt-16 pb-6 text-center text-xs text-stone-400 flex items-center justify-between border-t border-stone-200/60 mt-16">
        <span>Made with love for our wedding day</span>
        <button
          onClick={() => setShowPinModal(true)}
          className="text-stone-300 hover:text-stone-600 transition p-1"
          title="Admin"
        >
          <Lock className="w-3.5 h-3.5 opacity-50 hover:opacity-100" />
        </button>
      </footer>

      {/* PIN AUTH MODAL */}
      {showPinModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xs w-full p-6 shadow-xl text-center">
            <h3 className="text-lg font-serif font-medium text-stone-900">Couple Access</h3>
            <p className="text-xs text-stone-500 mt-1">Enter 4-digit PIN to manage items</p>
            <input
              type="password"
              maxLength={6}
              placeholder="••••"
              value={enteredPin}
              onChange={(e) => setEnteredPin(e.target.value)}
              className="w-full text-center text-xl tracking-widest border border-stone-300 rounded-lg px-3 py-2 my-4 focus:outline-none focus:ring-2 focus:ring-stone-900"
            />
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPinModal(false);
                  setEnteredPin("");
                }}
                className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs text-stone-700"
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
                className="px-4 py-1.5 bg-stone-900 text-white rounded-lg text-xs font-medium"
              >
                Unlock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GUEST ACTIVITY MODAL */}
      {showReservationsModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-xl font-serif font-medium text-stone-900 flex items-center gap-2">
                  <Heart className="w-5 h-5 text-rose-500 fill-rose-500" /> Guest Contributions & Wishes
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Complete list of guest contributions, contact emails, and blessings.
                </p>
              </div>
              <button
                onClick={() => setShowReservationsModal(false)}
                className="text-stone-400 hover:text-stone-700 text-sm font-medium"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto mt-4 space-y-3.5 flex-1 pr-1">
              {reservations.length === 0 ? (
                <div className="text-center py-12 text-stone-400 text-sm">
                  No guest contributions or wishes recorded yet.
                </div>
              ) : (
                reservations.map((r) => {
                  const matchedItem = items.find((it) => it.id === r.item_id);
                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded-xl border border-stone-200/90 bg-stone-50/70 flex flex-col gap-2.5 shadow-sm"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-semibold text-stone-900 text-sm">{r.guest_name}</div>
                          {r.guest_email && (
                            <div className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                              <Mail className="w-3 h-3 text-stone-400" /> {r.guest_email}
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          {r.contribution_amount ? (
                            <span className="font-semibold text-indigo-700 text-xs sm:text-sm bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-full">
                              ₹{r.contribution_amount.toLocaleString("en-IN")}
                            </span>
                          ) : (
                            <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 font-semibold px-2.5 py-1 rounded-full">
                              Full Item Gifted
                            </span>
                          )}
                          <div className="text-[10px] text-stone-400 mt-1">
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

                      <div className="text-xs text-stone-700 bg-white p-2.5 rounded-lg border border-stone-200/70 flex items-center justify-between">
                        <span>
                          <span className="font-medium text-stone-500">Item: </span>
                          <span className="font-semibold">{matchedItem ? matchedItem.title : "Registry Gift"}</span>
                        </span>
                        {matchedItem?.product_url && (
                          <a
                            href={matchedItem.product_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-stone-400 hover:text-stone-700"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      {r.guest_message ? (
                        <div className="text-xs italic text-stone-700 bg-amber-50/70 p-3 rounded-lg border border-amber-200/50">
                          "{r.guest_message}"
                        </div>
                      ) : (
                        <div className="text-[11px] text-stone-400 italic">
                          No written message attached.
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-stone-200 flex justify-end">
              <button
                onClick={() => setShowReservationsModal(false)}
                className="px-4 py-2 bg-stone-900 text-white rounded-lg text-xs font-medium hover:bg-stone-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD ITEM MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-serif font-medium text-stone-900 mb-4">
              Add Item to Registry
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Product Link (URL)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://amazon.in/... or any store"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    className="flex-1 border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                  <button
                    type="button"
                    onClick={handleScrape}
                    disabled={scraping || !urlInput}
                    className="bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs px-3 py-2 rounded-lg font-medium transition disabled:opacity-50"
                  >
                    {scraping ? <Loader2 className="w-4 h-4 animate-spin" /> : "Auto-fill"}
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddItem} className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Item Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1">
                      Price / Target (₹ INR)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 15000"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900 bg-white"
                    >
                      <option value="Home">Home</option>
                      <option value="Kitchen">Kitchen</option>
                      <option value="Travel">Travel</option>
                      <option value="Experiences">Experiences</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Image Link
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                {/* Group Gifting Toggle */}
                <div className="flex items-center gap-2 p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
                  <input
                    type="checkbox"
                    id="groupGiftToggle"
                    checked={isGroupGift}
                    onChange={(e) => setIsGroupGift(e.target.checked)}
                    className="rounded border-stone-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                  />
                  <label htmlFor="groupGiftToggle" className="text-xs text-indigo-900 font-medium cursor-pointer">
                    Enable Group Gifting (Pool money with progress bar)
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 border border-stone-300 rounded-lg text-sm text-stone-700 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-stone-900 text-white rounded-lg text-sm font-medium hover:bg-stone-800 disabled:opacity-50 flex items-center gap-1.5"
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

      {/* GUEST CONTRIBUTION MODAL */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-xl font-serif font-medium text-stone-900">
              {selectedItem.is_group_gift ? "Contribute to Gift" : "Gift Item"}
            </h3>
            <p className="text-stone-600 text-xs mt-1">{selectedItem.title}</p>

            {/* Store Link or UPI Info */}
            {selectedItem.is_group_gift ? (
              <div className="mt-4 p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <QrCode className="w-4 h-4 text-indigo-700" /> Transfer via UPI / GPay / PhonePe:
                </div>
                <div className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-indigo-100">
                  <span className="font-mono text-stone-900 font-medium select-all">
                    {COUPLE_UPI_ID}
                  </span>
                  <button
                    type="button"
                    onClick={copyUpiToClipboard}
                    className="flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2 py-1 rounded"
                  >
                    {copiedUpi ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-indigo-700">
                  Send your contribution via UPI, then confirm your details and wishes below!
                </p>
              </div>
            ) : (
              <a
                href={selectedItem.product_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center justify-center gap-2 w-full py-2.5 bg-amber-50 text-amber-900 border border-amber-200 rounded-xl text-sm font-medium hover:bg-amber-100 transition"
              >
                Open Product Link in New Tab <ExternalLink className="w-4 h-4" />
              </a>
            )}

            <form onSubmit={handleReserveSubmit} className="mt-4 space-y-3">
              {selectedItem.is_group_gift && (
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Your Contribution Amount (₹ INR) *
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 2000"
                    value={contributionAmount}
                    onChange={(e) => setContributionAmount(e.target.value)}
                    className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Aunt Sarah & Uncle Dave"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Your Email (for our Thank You note)
                </label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Wedding Message & Blessings
                </label>
                <textarea
                  rows={2}
                  placeholder="Wishing you both a lifetime of love and joy!"
                  value={guestMessage}
                  onChange={(e) => setGuestMessage(e.target.value)}
                  className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCancelModal}
                  className="px-4 py-2 border border-stone-300 rounded-lg text-sm text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reserving}
                  className="px-5 py-2 bg-stone-900 text-white rounded-lg text-sm font-medium hover:bg-stone-800 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {reserving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {selectedItem.is_group_gift ? "Confirm Contribution" : "Mark as Purchased"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}