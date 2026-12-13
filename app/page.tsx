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
  Pencil,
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

  const [isAdmin, setIsAdmin] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showReservationsModal, setShowReservationsModal] = useState(false);
  const [enteredPin, setEnteredPin] = useState("");
  const ADMIN_PIN = "1234";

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

  // Edit Item Modal Form state
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editCategory, setEditCategory] = useState("Home & Living");
  const [editIsGroupGift, setEditIsGroupGift] = useState(false);
  const [updatingItem, setUpdatingItem] = useState(false);

  // Guest Gift & Reservation Modal state
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestMessage, setGuestMessage] = useState("");
  const [contributionAmount, setContributionAmount] = useState("");
  const [reserving, setReserving] = useState(false);

  // Standalone Wedding Wishes Form state
  const [wishName, setWishName] = useState("");
  const [wishMessage, setWishMessage] = useState("");
  const [submittingWish, setSubmittingWish] = useState(false);
  const [wishSubmitted, setWishSubmitted] = useState(false);

  useEffect(() => {
    fetchItems();
    fetchReservations();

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
      alert("Could not automatically retrieve details. Please fill them in manually below.");
    } finally {
      setScraping(false);
    }
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!title) return;
    setSaving(true);

    const parsedPrice = price ? parseFloat(price) : 0;

    const { error } = await supabase.from("items").insert([
      {
        title,
        price: parsedPrice,
        image_url: imageUrl || null,
        product_url: urlInput || "",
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

  function handleOpenEditModal(item: Item) {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditUrl(item.product_url || "");
    const currentAmount = item.is_group_gift
      ? item.target_amount || item.price || 0
      : item.price || 0;
    setEditPrice(currentAmount ? currentAmount.toString() : "");
    setEditImageUrl(item.image_url || "");
    setEditCategory(item.category || "Home & Living");
    setEditIsGroupGift(item.is_group_gift);
  }

  async function handleUpdateItem(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem || !editTitle.trim()) return;
    setUpdatingItem(true);

    const parsedPrice = editPrice ? parseFloat(editPrice) : 0;
    const collected = editingItem.collected_amount || 0;
    const updatedPurchased = editIsGroupGift
      ? parsedPrice > 0 && collected >= parsedPrice
      : editingItem.is_purchased;

    const { error } = await supabase
      .from("items")
      .update({
        title: editTitle.trim(),
        product_url: editUrl.trim(),
        price: parsedPrice,
        image_url: editImageUrl.trim() || null,
        category: editCategory,
        is_group_gift: editIsGroupGift,
        target_amount: editIsGroupGift ? parsedPrice : 0,
        is_purchased: updatedPurchased,
      })
      .eq("id", editingItem.id);

    if (!error) {
      setEditingItem(null);
      fetchItems();
    } else {
      alert("Error updating item: " + error.message);
    }
    setUpdatingItem(false);
  }

  async function handleDeleteItem(id: string) {
    if (!confirm("Are you sure you want to remove this gift from the registry?")) return;

    await supabase
      .from("reservations")
      .update({ item_id: null })
      .eq("item_id", id);

    const { error } = await supabase.from("items").delete().eq("id", id);
    if (!error) {
      setItems((prev) => prev.filter((item) => item.id !== id));
    } else {
      alert("Could not delete item: " + error.message);
    }
  }

  function handleOpenGiftModal(item: Item) {
    setSelectedItem(item);
    setGuestName("");
    setGuestEmail("");
    setGuestMessage("");
    setContributionAmount("");
  }

  async function handleReserveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem || !guestName.trim()) return;
    setReserving(true);

    const amount = contributionAmount ? parseFloat(contributionAmount) : selectedItem.price;

    const { error: resError } = await supabase.from("reservations").insert([
      {
        item_id: selectedItem.id,
        guest_name: guestName.trim(),
        guest_email: guestEmail.trim() || null,
        guest_message: guestMessage.trim() || null,
        contribution_amount: amount,
      },
    ]);

    if (resError) {
      alert("Note: Could not record submission details: " + resError.message);
    }

    if (selectedItem.is_group_gift && contributionAmount) {
      const parsedAmount = parseFloat(contributionAmount);
      const newCollected = (selectedItem.collected_amount || 0) + parsedAmount;
      const isFullyFunded = newCollected >= selectedItem.target_amount;

      const { error: itemError } = await supabase
        .from("items")
        .update({
          collected_amount: newCollected,
          is_purchased: isFullyFunded,
        })
        .eq("id", selectedItem.id);

      if (itemError) {
        alert("Error updating item: " + itemError.message);
      }
    } else {
      const { error: itemError } = await supabase
        .from("items")
        .update({
          is_purchased: true,
        })
        .eq("id", selectedItem.id);

      if (itemError) {
        alert("Error updating item: " + itemError.message);
      }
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

  const featuredFunds = items.filter((item) => item.category === "Featured Fund");
  const regularItems = items.filter((item) => item.category !== "Featured Fund");

  const inputClass =
    "w-full border border-[#E4C3CA] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#8C233C] bg-[#FDF7F8]";

    function renderItemCard(item: Item, isFeatured = false) {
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
        className={`bg-white rounded-3xl overflow-hidden flex flex-col justify-between transition-all duration-300 ${
          isFeatured
            ? "border-2 border-[#C89B54] shadow-md hover:shadow-xl"
            : "border border-[#E4C3CA] shadow-sm hover:shadow-md hover:border-[#C89B54]"
        } ${item.is_purchased ? "opacity-65 bg-[#F9EBEE]" : ""}`}
      >
        <div>
          <div className={`${isFeatured ? "h-64" : "h-60"} bg-[#F9EBEE] relative overflow-hidden flex items-center justify-center`}>
            {item.image_url ? (
              <img
                src={item.image_url}
                alt={item.title}
                className="w-full h-full object-cover transition duration-500 hover:scale-105"
              />
            ) : (
              <Gift className="w-12 h-12 text-[#8C233C]/40" />
            )}

            {isAdmin && (
              <div className="absolute top-3 left-3 flex items-center gap-1.5 z-10">
                <button
                  onClick={() => handleOpenEditModal(item)}
                  className="bg-[#5C1628] text-[#F4D69A] p-2 rounded-full shadow hover:bg-[#7A1E36] transition border border-[#C89B54]/50"
                  title="Edit Item"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDeleteItem(item.id)}
                  className="bg-[#8C233C] text-white p-2 rounded-full shadow hover:bg-red-700 transition"
                  title="Delete Item"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {item.is_purchased && (
              <span className="absolute top-3 right-3 bg-[#5C1628] text-[#FDF7F8] text-[11px] font-medium px-3 py-1 rounded-full flex items-center gap-1 shadow-sm border border-[#C89B54]/40">
                <Check className="w-3 h-3 text-[#F4D69A]" /> Purchased
              </span>
            )}
            {item.is_group_gift && !item.is_purchased && (
              <span
                className={`absolute ${
                  isAdmin ? "bottom-3 left-3" : "top-3 left-3"
                } bg-[#5C1628] text-[#FDF7F8] text-[11px] font-medium px-3 py-1 rounded-full flex items-center gap-1 shadow-sm border border-[#C89B54]/40`}
              >
                <Users className="w-3 h-3 text-[#F4D69A]" /> {isFeatured ? "Featured Fund" : "Group Gift"}
              </span>
            )}
          </div>

          <div className="p-6 sm:p-7">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-[#8C233C] bg-[#F9EBEE] px-2.5 py-1 rounded-md border border-[#E4C3CA]/60">
              {item.category || "Wedding Gift"}
            </span>
            <h3 className="font-serif text-lg sm:text-xl text-[#5C1628] mt-3 line-clamp-2 leading-snug">
              {item.title}
            </h3>

            {item.is_group_gift ? (
              <div className="mt-4 pt-2 border-t border-[#E4C3CA]">
                <div className="flex justify-between text-xs text-[#2B1218]/80 mb-1.5 font-medium">
                  <span>₹{(item.collected_amount || 0).toLocaleString("en-IN")} contributed</span>
                  <span>₹{(item.target_amount || 0).toLocaleString("en-IN")} goal</span>
                </div>
                <div className="w-full bg-[#F9EBEE] rounded-full h-2.5 overflow-hidden border border-[#E4C3CA]">
                  <div
                    className="bg-gradient-to-r from-[#8C233C] to-[#C89B54] h-2.5 rounded-full transition-all duration-700"
                    style={{ width: `${percentFunded}%` }}
                  />
                </div>
              </div>
            ) : item.price ? (
              <p className="text-base sm:text-lg font-semibold text-[#5C1628] mt-3 font-sans">
                ₹{item.price.toLocaleString("en-IN")}
              </p>
            ) : null}
          </div>
        </div>

        <div className="p-6 sm:p-7 pt-0 space-y-2 font-sans">
          {item.is_purchased ? (
            <button
              disabled
              className="w-full bg-[#F9EBEE] text-[#5C1628]/50 py-3 rounded-2xl text-xs font-medium cursor-not-allowed border border-[#E4C3CA]"
            >
              Purchased • Thank You
            </button>
          ) : item.is_group_gift ? (
            <button
              onClick={() => handleOpenGiftModal(item)}
              className="w-full bg-[#5C1628] hover:bg-[#7A1E36] text-[#FDF7F8] py-3 rounded-2xl text-xs font-medium transition flex items-center justify-center gap-2 shadow-sm border border-[#C89B54]/40"
            >
              <Users className="w-3.5 h-3.5 text-[#F4D69A]" /> Contribute Any Amount
            </button>
          ) : (
            <button
              onClick={() => handleOpenGiftModal(item)}
              className="w-full py-3 bg-[#5C1628] hover:bg-[#7A1E36] text-[#FDF7F8] rounded-2xl text-xs font-medium transition flex items-center justify-center gap-1.5 shadow-sm border border-[#C89B54]/40"
            >
              Gift This Item
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#FDF7F8] text-[#2B1218] font-sans antialiased selection:bg-[#F3D5DC] selection:text-[#5C1628]">
      {isAdmin && (
        <div className="fixed top-4 right-4 z-50 bg-[#5C1628] text-[#FDF7F8] px-4 py-2.5 rounded-full shadow-xl flex items-center gap-3 border border-[#C89B54]/50 text-xs">
          <span className="flex items-center gap-1.5 text-[#F4D69A] font-medium tracking-wide">
            <Lock className="w-3.5 h-3.5" /> Couple Mode
          </span>
          <div className="h-3 w-[1px] bg-[#C89B54]/40" />
          <button
            onClick={() => {
              fetchReservations();
              setShowReservationsModal(true);
            }}
            className="hover:text-[#F4D69A] transition flex items-center gap-1.5 font-medium"
          >
            <ClipboardList className="w-3.5 h-3.5" /> Activity ({reservations.length})
          </button>
          <div className="h-3 w-[1px] bg-[#C89B54]/40" />
          <button
            onClick={() => setShowAddModal(true)}
            className="hover:text-[#F4D69A] transition flex items-center gap-1.5 font-medium"
          >
            <Plus className="w-3.5 h-3.5" /> Add Gift
          </button>
          <button
            onClick={() => setIsAdmin(false)}
            className="text-[#E4C3CA] hover:text-white underline ml-1"
          >
            Exit
          </button>
        </div>
      )}

      {/* SECTION 1: Personal Hero */}
      <header className="relative pt-24 pb-20 px-6 sm:px-12 text-center overflow-hidden border-b border-[#E4C3CA]/80 bg-gradient-to-b from-[#F9EBEE] via-[#FDF7F8] to-[#FDF7F8]">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="inline-flex items-center justify-center gap-2 text-xs uppercase tracking-[0.25em] text-[#8C233C] font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-[#C89B54]" /> Wedding Celebration & Registry
          </div>
          <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-light tracking-tight text-[#5C1628] font-serif">
            Kevin <span className="text-[#C89B54] italic font-normal">&</span> Abigail
          </h1>
          <p className="text-base sm:text-xl text-[#8C233C]/85 italic font-serif max-w-lg mx-auto pt-1">
            Beginning our forever together
          </p>
          <div className="w-24 h-[1px] bg-gradient-to-r from-transparent via-[#C89B54] to-transparent mx-auto mt-6" />
        </div>
      </header>

      {/* SECTION 2: Personal Note */}
      <section className="max-w-3xl mx-auto px-6 sm:px-12 py-16 text-center space-y-5">
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-light text-[#5C1628] font-serif italic">
          A Note From Us
        </h2>
        <div className="space-y-4 text-base sm:text-lg leading-relaxed text-[#2B1218]/85">
          <p>
            Celebrating our wedding with the people we love most means the world to us. Your love, prayers, and presence as we step into this new chapter are truly the greatest blessings we could ask for.
          </p>
          <p>
            For those who have asked how they might bless our new home and adventures ahead, we have curated a small collection of funds and pieces we will genuinely use and cherish for years to come.
          </p>
        </div>
      </section>

      {/* SECTION 3: Guide & Guestbook */}
      <section className="max-w-7xl mx-auto px-6 sm:px-12 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white p-8 sm:p-10 rounded-3xl border border-[#E4C3CA] shadow-sm space-y-6">
            <div className="space-y-1.5 border-b border-[#E4C3CA]/60 pb-4">
              <span className="text-[11px] uppercase tracking-widest text-[#8C233C] font-semibold">
                Guide
              </span>
              <h3 className="text-2xl sm:text-3xl font-serif text-[#5C1628] font-light">
                How the Registry Works
              </h3>
              <p className="text-xs sm:text-sm text-[#2B1218]/70">
                Three simple steps to choose a gift and avoid duplicates:
              </p>
            </div>

            <div className="space-y-5">
              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 rounded-full bg-[#5C1628] text-[#FDF7F8] font-serif font-medium flex-shrink-0 flex items-center justify-center text-sm border border-[#C89B54]/40">
                  1
                </div>
                <div>
                  <h4 className="font-semibold text-sm sm:text-base text-[#5C1628]">Choose a Gift or Fund</h4>
                  <p className="text-xs sm:text-sm text-[#2B1218]/75 leading-relaxed mt-0.5">
                    Contribute toward one of our featured funds or browse the items we have picked out for our home.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 rounded-full bg-[#5C1628] text-[#FDF7F8] font-serif font-medium flex-shrink-0 flex items-center justify-center text-sm border border-[#C89B54]/40">
                  2
                </div>
                <div>
                  <h4 className="font-semibold text-sm sm:text-base text-[#5C1628]">Purchase or Contribute</h4>
                  <p className="text-xs sm:text-sm text-[#2B1218]/75 leading-relaxed mt-0.5">
                    Contribute any amount toward a group fund via UPI, or follow the store link to order a gift directly.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 rounded-full bg-[#5C1628] text-[#FDF7F8] font-serif font-medium flex-shrink-0 flex items-center justify-center text-sm border border-[#C89B54]/40">
                  3
                </div>
                <div>
                  <h4 className="font-semibold text-sm sm:text-base text-[#5C1628]">Confirm & Leave a Note</h4>
                  <p className="text-xs sm:text-sm text-[#2B1218]/75 leading-relaxed mt-0.5">
                    Add your name and a wedding wish so we know who to thank and other guests see the updated progress.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white p-8 sm:p-10 rounded-3xl border border-[#E4C3CA] shadow-sm space-y-6">
            <div className="space-y-1.5 border-b border-[#E4C3CA]/60 pb-4">
              <span className="text-[11px] uppercase tracking-widest text-[#8C233C] font-semibold">
                Guestbook
              </span>
              <h3 className="text-2xl sm:text-3xl font-serif text-[#5C1628] font-light">
                Leave Us a Wedding Wish
              </h3>
              <p className="text-xs sm:text-sm text-[#2B1218]/75 leading-relaxed">
                Share a blessing, a favourite memory, or a few words for our marriage—we will treasure every note after the celebrations.
              </p>
            </div>

            {wishSubmitted ? (
              <div className="bg-[#F9EBEE] p-6 rounded-2xl border border-[#E4C3CA] space-y-2 text-center">
                <CheckCircle2 className="w-7 h-7 text-[#8C233C] mx-auto" />
                <p className="font-serif text-[#5C1628] font-medium text-base">Thank you!</p>
                <p className="text-xs text-[#2B1218]/80">We look forward to reading your message.</p>
                <button
                  onClick={() => setWishSubmitted(false)}
                  className="mt-3 text-xs text-[#5C1628] underline hover:text-[#8C233C] transition font-medium"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSendWish} className="space-y-4 text-left">
                <div>
                  <label className="block text-xs font-medium text-[#5C1628] mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Uncle David or Sarah"
                    value={wishName}
                    onChange={(e) => setWishName(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C1628] mb-1">
                    Wedding Wish / Message *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Wishing you both a lifetime filled with laughter, love, and joy..."
                    value={wishMessage}
                    onChange={(e) => setWishMessage(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingWish}
                  className="w-full bg-[#5C1628] hover:bg-[#7A1E36] text-[#FDF7F8] py-3 rounded-2xl text-xs font-medium transition flex items-center justify-center gap-2 shadow-sm border border-[#C89B54]/40"
                >
                  {submittingWish ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5 text-[#F4D69A]" /> Send Wedding Wish
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 4: Pinned Featured Funds (Honeymoon & Car Funds) */}
      {!loading && featuredFunds.length > 0 && (
        <section className="max-w-7xl mx-auto px-6 sm:px-12 pt-14 pb-4">
          <div className="bg-gradient-to-b from-[#F9EBEE] to-[#FDF7F8] border border-[#C89B54]/50 rounded-[2rem] p-6 sm:p-10 shadow-xs">
            <div className="text-center space-y-2 mb-10">
              <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.25em] text-[#8C233C] font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-[#C89B54]" /> Featured Funds
              </span>
              <h3 className="text-3xl sm:text-4xl font-light font-serif text-[#5C1628]">
                Big Dreams Ahead
              </h3>
              <p className="text-sm sm:text-base text-[#8C233C]/80 italic font-serif max-w-xl mx-auto">
                Contribute any amount toward our first adventures and milestones together.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              {featuredFunds.map((item) => renderItemCard(item, true))}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 5: Registry Catalog */}
      <section className="max-w-7xl mx-auto px-6 sm:px-12 py-16">
        <div className="text-center space-y-2 mb-12">
          <span className="text-xs uppercase tracking-[0.25em] text-[#8C233C] font-semibold">
            Our Wishlist
          </span>
          <h3 className="text-3xl sm:text-4xl md:text-5xl font-light font-serif text-[#5C1628]">
            For Our New Home
          </h3>
          <p className="text-base sm:text-lg text-[#8C233C]/80 italic font-serif">
            Thoughtful pieces for the life we are building together.
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-[#8C233C]" />
          </div>
        ) : regularItems.length === 0 && featuredFunds.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-[#E4C3CA] rounded-3xl bg-white/60 p-8 max-w-md mx-auto">
            <Gift className="w-10 h-10 text-[#8C233C] mx-auto mb-3" />
            <p className="font-serif text-[#5C1628] text-base">Our registry collection is being updated.</p>
            <p className="text-xs text-[#2B1218]/60 mt-1">Please check back again soon.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {regularItems.map((item) => renderItemCard(item, false))}
          </div>
        )}
      </section>

      {/* SECTION 6: Royal Maroon Closing Banner */}
      <section className="bg-gradient-to-br from-[#5C1628] via-[#4A101F] to-[#3B0C18] text-[#FDF7F8] py-20 px-6 sm:px-12 mt-16 border-t border-[#C89B54]/40">
        <div className="max-w-3xl mx-auto text-center space-y-5">
          <div className="w-10 h-10 rounded-full bg-[#C89B54]/20 text-[#F4D69A] flex items-center justify-center mx-auto border border-[#C89B54]/40">
            <Heart className="w-5 h-5 fill-[#F4D69A]" />
          </div>
          <h3 className="text-3xl sm:text-4xl md:text-5xl font-serif font-light text-[#FDF7F8]">
            With Love & Gratitude
          </h3>
          <p className="text-base sm:text-lg text-[#F9EBEE]/90 leading-relaxed max-w-2xl mx-auto">
            Thank you for celebrating this milestone with us and for your warmth, generosity, and love as we begin our marriage. We cannot wait to share this special day with you.
          </p>
          <div className="pt-2 text-xl sm:text-2xl font-serif italic text-[#F4D69A]">
            Kevin & Abigail
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#3B0C18] text-[#E4C3CA]/60 py-6 px-6 sm:px-12 border-t border-[#C89B54]/20">
        <div className="flex items-center justify-between max-w-7xl mx-auto text-[11px]">
          <span>Celebrating Kevin & Abigail</span>
          <button
            onClick={() => setShowPinModal(true)}
            className="text-[#E4C3CA]/40 hover:text-[#F4D69A] transition p-1.5"
            title="Couple Access"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
        </div>
      </footer>

      {/* GUEST CONTRIBUTION & MARK AS PURCHASED MODAL */}
      {selectedItem && (
        <div className="fixed inset-0 bg-[#2B1218]/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-[#E4C3CA] font-sans">
            <h3 className="text-xl font-serif text-[#5C1628]">
              {selectedItem.is_group_gift ? "Contribute to Fund" : "Gift This Item"}
            </h3>
            <p className="text-xs text-[#2B1218]/70 mt-1 font-medium">{selectedItem.title}</p>

            {selectedItem.is_group_gift ? (
              <div className="mt-4 p-3.5 bg-[#F9EBEE] border border-[#E4C3CA] rounded-2xl text-xs space-y-2">
                <div className="flex items-center gap-2 font-medium text-[#5C1628]">
                  <QrCode className="w-4 h-4 text-[#8C233C]" /> Transfer via UPI / GPay / PhonePe:
                </div>
                <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-[#E4C3CA]">
                  <span className="font-mono text-[#5C1628] font-medium select-all">
                    {COUPLE_UPI_ID}
                  </span>
                  <button
                    type="button"
                    onClick={copyUpiToClipboard}
                    className="flex items-center gap-1 text-[11px] font-semibold text-[#5C1628] hover:text-[#8C233C] bg-[#F9EBEE] px-2 py-1 rounded-lg border border-[#E4C3CA] transition"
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
                <p className="text-[11px] text-[#2B1218]/75 leading-relaxed">
                  Send your contribution via UPI, then confirm your details and wedding wish below.
                </p>
              </div>
            ) : (
              selectedItem.product_url && (
                <a
                  href={selectedItem.product_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 flex items-center justify-center gap-2 w-full py-2.5 bg-[#F9EBEE] text-[#5C1628] border border-[#E4C3CA] rounded-xl text-xs font-semibold hover:bg-[#F3D5DC]/60 transition"
                >
                  Open Store Website <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )
            )}

            <form onSubmit={handleReserveSubmit} className="mt-4 space-y-3">
              {selectedItem.is_group_gift && (
                <div>
                  <label className="block text-xs font-medium text-[#5C1628] mb-1">
                    Your Contribution Amount (₹ INR) *
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 5000"
                    value={contributionAmount}
                    onChange={(e) => setContributionAmount(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#5C1628] mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Aunt Sarah & Uncle Dave"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C1628] mb-1">
                  Your Email (Optional, for our thank-you note)
                </label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C1628] mb-1">
                  Wedding Wish / Note for Kevin & Abigail
                </label>
                <textarea
                  rows={2}
                  placeholder="Wishing you both a lifetime of happiness, joy, and laughter!"
                  value={guestMessage}
                  onChange={(e) => setGuestMessage(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(null);
                    setGuestName("");
                    setGuestEmail("");
                    setGuestMessage("");
                    setContributionAmount("");
                  }}
                  className="px-4 py-2 border border-[#E4C3CA] rounded-xl text-xs text-[#2B1218] hover:bg-[#F9EBEE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reserving}
                  className="px-5 py-2 bg-[#5C1628] text-[#FDF7F8] rounded-xl text-xs font-medium hover:bg-[#7A1E36] transition disabled:opacity-50 flex items-center gap-1.5 shadow-sm border border-[#C89B54]/40"
                >
                  {reserving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {selectedItem.is_group_gift ? "Confirm Contribution" : "Mark as Purchased"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: COUPLE PIN AUTH */}
      {showPinModal && (
        <div className="fixed inset-0 bg-[#2B1218]/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xs w-full p-6 shadow-2xl text-center border border-[#E4C3CA]">
            <h3 className="text-lg font-serif font-medium text-[#5C1628]">Couple Access</h3>
            <p className="text-xs text-[#2B1218]/60 mt-1">Enter your 4-digit PIN</p>
            <input
              type="password"
              maxLength={6}
              placeholder="••••"
              value={enteredPin}
              onChange={(e) => setEnteredPin(e.target.value)}
              className="w-full text-center text-xl tracking-widest border border-[#E4C3CA] rounded-xl px-3 py-2 my-4 focus:outline-none focus:ring-2 focus:ring-[#8C233C] bg-[#FDF7F8]"
            />
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPinModal(false);
                  setEnteredPin("");
                }}
                className="px-3 py-1.5 border border-[#E4C3CA] rounded-xl text-xs text-[#2B1218] hover:bg-[#F9EBEE]"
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
                className="px-4 py-1.5 bg-[#5C1628] text-[#FDF7F8] rounded-xl text-xs font-medium hover:bg-[#7A1E36] transition"
              >
                Unlock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: COUPLE ACTIVITY & WISHES DASHBOARD */}
      {showReservationsModal && (
        <div className="fixed inset-0 bg-[#2B1218]/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl max-h-[85vh] flex flex-col border border-[#E4C3CA]">
            <div className="flex items-center justify-between border-b border-[#E4C3CA] pb-4">
              <div>
                <h3 className="text-xl font-serif text-[#5C1628] flex items-center gap-2">
                  <Heart className="w-5 h-5 text-[#8C233C] fill-[#8C233C]" /> Guest Activity & Wishes
                </h3>
                <p className="text-xs text-[#2B1218]/70 mt-0.5">
                  Live contributions and personal wedding wishes from guests.
                </p>
              </div>
              <button
                onClick={() => setShowReservationsModal(false)}
                className="text-[#8C233C]/60 hover:text-[#5C1628] text-base font-medium"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto mt-4 space-y-3 flex-1 pr-1">
              {reservations.length === 0 ? (
                <div className="text-center py-16 text-[#2B1218]/50 text-sm italic font-serif">
                  No activity recorded yet.
                </div>
              ) : (
                reservations.map((r) => {
                  const matchedItem = items.find((it) => it.id === r.item_id);
                  const isWishOnly = !r.item_id;

                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded-2xl border border-[#E4C3CA] bg-[#F9EBEE]/60 flex flex-col gap-2 shadow-sm"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-semibold text-[#5C1628] text-sm">{r.guest_name}</div>
                          {r.guest_email && (
                            <div className="text-xs text-[#2B1218]/60 flex items-center gap-1 mt-0.5">
                              <Mail className="w-3 h-3 text-[#8C233C]" /> {r.guest_email}
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          {isWishOnly ? (
                            <span className="text-xs text-[#F4D69A] bg-[#5C1628] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 justify-end">
                              <MessageSquare className="w-3 h-3" /> Wedding Wish
                            </span>
                          ) : r.contribution_amount ? (
                            <span className="font-semibold text-[#5C1628] text-xs bg-white border border-[#E4C3CA] px-2.5 py-1 rounded-full">
                              ₹{r.contribution_amount.toLocaleString("en-IN")}
                            </span>
                          ) : (
                            <span className="text-xs text-[#5C1628] bg-white border border-[#E4C3CA] font-semibold px-2.5 py-1 rounded-full">
                              Gift Marked as Purchased
                            </span>
                          )}
                          <div className="text-[10px] text-[#2B1218]/45 mt-1">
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
                        <div className="text-xs text-[#2B1218] bg-white p-2.5 rounded-xl border border-[#E4C3CA] flex items-center justify-between">
                          <span>
                            <span className="text-[#2B1218]/60">Gift: </span>
                            <span className="font-medium text-[#5C1628]">{matchedItem.title}</span>
                          </span>
                        </div>
                      )}

                      {r.guest_message && (
                        <div className="text-xs italic text-[#2B1218]/90 bg-white p-3 rounded-xl border border-[#E4C3CA] font-serif">
                          &quot;{r.guest_message}&quot;
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-4 border-t border-[#E4C3CA] flex justify-end">
              <button
                onClick={() => setShowReservationsModal(false)}
                className="px-5 py-2 bg-[#5C1628] text-[#FDF7F8] rounded-xl text-xs font-medium hover:bg-[#7A1E36] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD ITEM */}
      {showAddModal && (
        <div className="fixed inset-0 bg-[#2B1218]/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto border border-[#E4C3CA]">
            <h3 className="text-xl font-serif text-[#5C1628] mb-4">
              Add Gift or Fund to Registry
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C1628] mb-1">
                  Product Link (URL — Optional for Featured Funds)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://amazon.in/... or leave blank for a fund"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={handleScrape}
                    disabled={scraping || !urlInput}
                    className="bg-[#5C1628] hover:bg-[#7A1E36] text-[#FDF7F8] text-xs px-3 py-2 rounded-xl font-medium transition disabled:opacity-50"
                  >
                    {scraping ? <Loader2 className="w-4 h-4 animate-spin" /> : "Auto-fill"}
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddItem} className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-[#5C1628] mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Honeymoon Fund or First Car Fund"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5C1628] mb-1">
                      Price / Target Goal (₹ INR)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 100000"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C1628] mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        if (e.target.value === "Featured Fund") {
                          setIsGroupGift(true);
                        }
                      }}
                      className={inputClass}
                    >
                      <option value="Featured Fund">Featured Fund (Pinned at Top)</option>
                      <option value="Home & Living">Home & Living</option>
                      <option value="Kitchen & Dining">Kitchen & Dining</option>
                      <option value="Travel & Honeymoon">Travel & Honeymoon</option>
                      <option value="Experiences">Experiences</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C1628] mb-1">
                    Image Link (URL)
                  </label>
                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/..."
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="flex items-center gap-2 p-3 bg-[#F9EBEE] border border-[#E4C3CA] rounded-xl">
                  <input
                    type="checkbox"
                    id="groupGiftToggle"
                    checked={isGroupGift}
                    onChange={(e) => setIsGroupGift(e.target.checked)}
                    className="rounded border-[#E4C3CA] text-[#5C1628] focus:ring-[#8C233C] w-4 h-4"
                  />
                  <label htmlFor="groupGiftToggle" className="text-xs text-[#5C1628] font-medium cursor-pointer">
                    Enable Group Contribution (Allows pooling toward a goal)
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 border border-[#E4C3CA] rounded-xl text-xs text-[#2B1218] hover:bg-[#F9EBEE]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-[#5C1628] text-[#FDF7F8] rounded-xl text-xs font-medium hover:bg-[#7A1E36] transition disabled:opacity-50 flex items-center gap-1.5 border border-[#C89B54]/40"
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

      {/* MODAL: EDIT ITEM (Couple Mode) */}
      {editingItem && (
        <div className="fixed inset-0 bg-[#2B1218]/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto border border-[#E4C3CA]">
            <h3 className="text-xl font-serif text-[#5C1628] mb-4">
              Edit Registry Item
            </h3>

            <form onSubmit={handleUpdateItem} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C1628] mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C1628] mb-1">
                    Price / Target Goal (₹ INR)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C1628] mb-1">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => {
                      setEditCategory(e.target.value);
                      if (e.target.value === "Featured Fund") {
                        setEditIsGroupGift(true);
                      }
                    }}
                    className={inputClass}
                  >
                    <option value="Featured Fund">Featured Fund (Pinned at Top)</option>
                    <option value="Home & Living">Home & Living</option>
                    <option value="Kitchen & Dining">Kitchen & Dining</option>
                    <option value="Travel & Honeymoon">Travel & Honeymoon</option>
                    <option value="Experiences">Experiences</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C1628] mb-1">
                  Image Link (URL)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={editImageUrl}
                  onChange={(e) => setEditImageUrl(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C1628] mb-1">
                  Product Link (URL — Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="flex items-center gap-2 p-3 bg-[#F9EBEE] border border-[#E4C3CA] rounded-xl">
                <input
                  type="checkbox"
                  id="editGroupGiftToggle"
                  checked={editIsGroupGift}
                  onChange={(e) => setEditIsGroupGift(e.target.checked)}
                  className="rounded border-[#E4C3CA] text-[#5C1628] focus:ring-[#8C233C] w-4 h-4"
                />
                <label htmlFor="editGroupGiftToggle" className="text-xs text-[#5C1628] font-medium cursor-pointer">
                  Enable Group Contribution (Switch between Direct Purchase & Pooling)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 border border-[#E4C3CA] rounded-xl text-xs text-[#2B1218] hover:bg-[#F9EBEE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingItem}
                  className="px-5 py-2 bg-[#5C1628] text-[#FDF7F8] rounded-xl text-xs font-medium hover:bg-[#7A1E36] transition disabled:opacity-50 flex items-center gap-1.5 border border-[#C89B54]/40"
                >
                  {updatingItem && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}