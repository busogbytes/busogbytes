"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/**
 * ✅ FULL WORKING (NO FIREBASE)
 * - Uses number-based choices for ALL option questions (1/2/3...)
 * - One question at a time
 * - Orders + Reviews saved locally (localStorage) for now
 * - Owner Panel password: BUSOGBYTES
 * - Owner panel can mark orders as DELIVERED / PENDING
 * - Ratings: customers submit 1–5 stars; owner sees average
 *
 * Image header: /images/pastil.png
 */

const BUSINESS = {
  name: "BusogBytes",
  contact: {
    facebookPage: "https://www.facebook.com/profile.php?id=61584230859817",
    location: "NU-Dasmariñas",
    hours: "8:00 AM – 5:00 PM (Cut-off: 5:00 PM)",
    payment: "Cash / GCash",
    deliveryPolicy:
      "Free delivery within SM Dasmariñas & NU-Dasma vicinity. Otherwise: ₱50 for first 5 km + ₱10 per additional km.",
    deliveryMinimum: "Minimum 2 orders for delivery.",
    cutoffTime: "5:00 PM",
  },
  deliveryFee: {
    baseKm: 5,
    baseFee: 50,
    perAdditionalKm: 10,
    freeZones: ["SM Dasmariñas", "SM Dasma", "NU-Dasmariñas", "NU-Dasma", "NU-D"],
  },
  menu: [
    { id: "A", name: "Chicken Pastil with Egg and Cucumber", price: 70, note: "Includes boiled egg + cucumber" },
    { id: "B", name: "Chicken Pastil (No Egg, with Cucumber)", price: 50, note: "No egg, includes cucumber" },
    { id: "C", name: "Customized Chicken Pastil", price: 70, note: "Custom add-ons available" },
  ],
};

const HERO_IMAGE = "/images/pastil.png";
const OWNER_PASSWORD = "BUSOGBYTES";

const ORDERS_KEY = "BUSOG_ORDERS";
const REVIEWS_KEY = "BUSOG_REVIEWS";
const OWNER_SESSION_KEY = "BUSOG_OWNER_SESSION";

/* ================= HELPERS ================= */

function normalize(s) {
  return String(s || "").trim().toLowerCase();
}
function peso(n) {
  return `₱${Number(n || 0).toLocaleString("en-PH")}`;
}
function nowId(prefix) {
  return `${prefix}-${Date.now()}`;
}
function loadList(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function saveList(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
}

function getChoiceNumber(text) {
  const t = String(text || "").trim();
  if (!/^\d+$/.test(t)) return null;
  const n = parseInt(t, 10);
  return Number.isFinite(n) ? n : null;
}
function promptChoices(title, choices) {
  return `${title}\nReply with a number:\n` + choices.map((c) => `${c.n} – ${c.label}`).join("\n");
}
function invalidChoiceMessage(choices) {
  return `Invalid choice.\nReply with:\n` + choices.map((c) => `${c.n} – ${c.label}`).join("\n");
}

function parseQty(text) {
  const num = String(text).match(/\d+/);
  if (!num) return null;
  const n = parseInt(num[0], 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n > 50) return 50;
  return n;
}

function isPhoneLike(text) {
  const digits = String(text || "").replace(/[^\d]/g, "");
  return digits.length >= 10 && digits.length <= 13;
}

function computeSubtotal(menu, itemId, qty) {
  const item = menu.find((m) => m.id === itemId);
  if (!item) return 0;
  return item.price * qty;
}

function computeDeliveryFee({ feeConfig, deliveryType, place, distanceKm }) {
  if (deliveryType !== "DELIVERY") return 0;

  const p = normalize(place);
  const isFree = feeConfig.freeZones.some((z) => p.includes(normalize(z)));
  if (isFree) return 0;

  if (distanceKm == null) return null;

  const km = Math.max(0, distanceKm);
  if (km <= feeConfig.baseKm) return feeConfig.baseFee;

  const extraKm = Math.ceil(km - feeConfig.baseKm);
  return feeConfig.baseFee + extraKm * feeConfig.perAdditionalKm;
}

/* ================= MAIN PAGE ================= */

export default function Home() {
  const [showOwner, setShowOwner] = useState(false);

  return (
    <main style={styles.page}>
      <div style={styles.wrapper}>
        {/* LEFT */}
        <section style={styles.left}>
          <div style={styles.heroWrap}>
            <img src={HERO_IMAGE} alt="Chicken Pastil Pubmat" style={styles.heroImage} />
          </div>

          <div style={styles.gridTwo}>
            <div style={styles.card}>
              <div style={styles.cardTitle}>Store Information</div>
              <Info label="Location" value={BUSINESS.contact.location} />
              <Info label="Hours" value={BUSINESS.contact.hours} />
              <Info label="Delivery" value={BUSINESS.contact.deliveryPolicy} />
              <Info label="Minimum" value={BUSINESS.contact.deliveryMinimum} />
              <Info label="Payment" value={BUSINESS.contact.payment} />

              <a href={BUSINESS.contact.facebookPage} target="_blank" rel="noreferrer" style={styles.fbBtn}>
                Visit our Facebook Page
              </a>
            </div>

            <div style={styles.card}>
              <div style={styles.cardTitle}>Menu</div>
              {BUSINESS.menu.map((item) => (
                <div key={item.id} style={styles.menuItem}>
                  <div style={styles.menuRow}>
                    <span style={styles.menuName}>
                      ({item.id}) {item.name}
                    </span>
                    <span style={styles.menuPrice}>{peso(item.price)}</span>
                  </div>
                  <div style={styles.menuNote}>{item.note}</div>
                </div>
              ))}
            </div>
          </div>

          <RatingBox />

          <div style={styles.ownerRow}>
            <button style={styles.ownerBtn} onClick={() => setShowOwner(true)}>
              Owner Login
            </button>
          </div>
        </section>

        {/* RIGHT */}
        <section style={styles.right}>
          <div style={styles.chatHeader}>
            <div style={styles.chatTitle}>Chat & Order</div>
            <div style={styles.chatSub}>Reply using numbers for options.</div>
          </div>
          <Chat business={BUSINESS} />
        </section>
      </div>

      {showOwner && <OwnerPanelModal onClose={() => setShowOwner(false)} />}
    </main>
  );
}

/* ================= CUSTOMER RATING ================= */

function RatingBox() {
  const [selected, setSelected] = useState(0);
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  function submit() {
    if (selected < 1 || selected > 5) {
      setSavedMsg("Please select a star rating (1–5).");
      return;
    }

    const review = {
      id: nowId("REV"),
      createdAt: Date.now(),
      stars: selected,
      name: name.trim() || "Anonymous",
      comment: comment.trim(),
    };

    const list = loadList(REVIEWS_KEY);
    list.push(review);
    saveList(REVIEWS_KEY, list);

    setSelected(0);
    setName("");
    setComment("");
    setSavedMsg("Thank you! Your review has been submitted.");
    setTimeout(() => setSavedMsg(""), 3000);
  }

  return (
    <div style={styles.card}>
      <div style={styles.cardTitle}>Rate our Service</div>
      <div style={styles.smallText}>Tap stars then submit.</div>

      <Stars value={selected} onChange={setSelected} />

      <input style={styles.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (optional)" />

      <textarea
        style={styles.textarea}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Comment (optional)"
        rows={3}
      />

      <button style={styles.primaryBtn} onClick={submit}>
        Submit Review
      </button>

      {savedMsg && <div style={styles.savedMsg}>{savedMsg}</div>}
    </div>
  );
}

function Stars({ value, onChange }) {
  return (
    <div style={styles.starsRow} aria-label="Star rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= value;
        return (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            style={{ ...styles.starBtn, ...(active ? styles.starActive : styles.starInactive) }}
            aria-label={`${n} star`}
            title={`${n} star`}
          >
            ★
          </button>
        );
      })}
    </div>
  );
}

/* ================= OWNER PANEL ================= */

function OwnerPanelModal({ onClose }) {
  const [authed, setAuthed] = useState(false);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    const ok = localStorage.getItem(OWNER_SESSION_KEY) === "true";
    setAuthed(ok);
  }, []);

  function login() {
    if (pw === OWNER_PASSWORD) {
      localStorage.setItem(OWNER_SESSION_KEY, "true");
      setAuthed(true);
      setErr("");
      setPw("");
      return;
    }
    setErr("Incorrect password.");
  }

  function logout() {
    localStorage.removeItem(OWNER_SESSION_KEY);
    setAuthed(false);
  }

  return (
    <div style={styles.modalOverlay} onMouseDown={onClose}>
      <div style={styles.modal} onMouseDown={(e) => e.stopPropagation()}>
        <div style={styles.modalHead}>
          <div style={styles.modalTitle}>Owner Panel</div>
          <button style={styles.modalClose} onClick={onClose}>
            ✕
          </button>
        </div>

        {!authed ? (
          <div style={styles.modalBody}>
            <div style={styles.smallText}>Enter the owner password to view Orders + Ratings.</div>

            <input
              style={styles.modalInput}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder="Owner password"
              type="password"
              onKeyDown={(e) => e.key === "Enter" && login()}
            />

            {err && <div style={styles.errorText}>{err}</div>}

            <button style={styles.modalBtn} onClick={login}>
              Login
            </button>

            <div style={styles.smallHint}>Password is case-sensitive.</div>
          </div>
        ) : (
          <div style={styles.modalBody}>
            <div style={styles.modalActions}>
              <button style={styles.smallBtn} onClick={logout}>
                Logout
              </button>
              <button style={styles.smallBtn} onClick={() => window.location.reload()}>
                Reload
              </button>
            </div>

            <div style={styles.ownerGrid}>
              <OrdersDirectoryAdmin />
              <RatingsAdmin />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function OrdersDirectoryAdmin() {
  const [orders, setOrders] = useState([]);

  function refresh() {
    setOrders(loadList(ORDERS_KEY));
  }

  useEffect(() => {
    refresh();
  }, []);

  function clearAll() {
    localStorage.removeItem(ORDERS_KEY);
    refresh();
  }

  function setDelivered(orderId, delivered) {
    const list = loadList(ORDERS_KEY).map((o) =>
      o.id === orderId ? { ...o, delivered: !!delivered, deliveredAt: delivered ? Date.now() : null } : o
    );
    saveList(ORDERS_KEY, list);
    setOrders(list);
  }

  return (
    <div style={styles.adminCard}>
      <div style={styles.dirHeader}>
        <div style={styles.cardTitle}>Orders Directory</div>
        <div style={styles.dirBtns}>
          <button style={styles.smallBtn} onClick={refresh}>
            Refresh
          </button>
          <button style={{ ...styles.smallBtn, background: "#ffe6e6", borderColor: "#ffcccc" }} onClick={clearAll}>
            Clear
          </button>
        </div>
      </div>

      {orders.length === 0 ? (
        <div style={styles.dirEmpty}>No orders yet.</div>
      ) : (
        <div style={styles.dirList}>
          {orders
            .slice()
            .reverse()
            .map((o) => (
              <div key={o.id} style={styles.dirItem}>
                <div style={styles.dirTop}>
                  <b>{o.id}</b>

                  <div style={styles.statusRow}>
                    <span style={{ ...styles.statusPill, ...(o.delivered ? styles.statusDelivered : styles.statusPending) }}>
                      {o.delivered ? "DELIVERED" : "PENDING"}
                    </span>

                    <label style={styles.switchWrap} title="Mark delivered">
                      <input type="checkbox" checked={!!o.delivered} onChange={(e) => setDelivered(o.id, e.target.checked)} />
                      <span style={styles.switchText}>Delivered</span>
                    </label>
                  </div>
                </div>

                <div style={styles.dirLine}>
                  <span>Customer:</span> <b>{o.customerName}</b> ({o.phone})
                </div>
                <div style={styles.dirLine}>
                  <span>Item:</span> ({o.itemId}) {o.itemName} × {o.qty}
                </div>
                <div style={styles.dirLine}>
                  <span>Type:</span> {o.deliveryType}
                </div>
                <div style={styles.dirLine}>
                  <span>Location:</span> {o.location}
                </div>
                <div style={styles.dirLine}>
                  <span>Landmark:</span> {o.landmark || "—"}
                </div>
                <div style={styles.dirLine}>
                  <span>Payment:</span> {o.payment}
                </div>
                <div style={styles.dirLine}>
                  <span>Subtotal:</span> {peso(o.subtotal)}
                </div>
                <div style={styles.dirLine}>
                  <span>Delivery fee:</span> {o.deliveryFee == null ? "To be calculated" : peso(o.deliveryFee)}
                </div>
                <div style={styles.dirLine}>
                  <span>Total:</span> <b>{o.total == null ? "To be calculated" : peso(o.total)}</b>
                </div>

                <div style={styles.dirTime}>Saved: {new Date(o.createdAt).toLocaleString()}</div>
                {o.delivered && o.deliveredAt && <div style={styles.dirTime}>Delivered: {new Date(o.deliveredAt).toLocaleString()}</div>}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function RatingsAdmin() {
  const [reviews, setReviews] = useState([]);

  function refresh() {
    setReviews(loadList(REVIEWS_KEY));
  }

  useEffect(() => {
    refresh();
  }, []);

  function clearAll() {
    localStorage.removeItem(REVIEWS_KEY);
    refresh();
  }

  const { avg, count } = useMemo(() => {
    const c = reviews.length;
    if (c === 0) return { avg: 0, count: 0 };
    const sum = reviews.reduce((a, r) => a + (Number(r.stars) || 0), 0);
    return { avg: sum / c, count: c };
  }, [reviews]);

  return (
    <div style={styles.adminCard}>
      <div style={styles.dirHeader}>
        <div style={styles.cardTitle}>Ratings</div>
        <div style={styles.dirBtns}>
          <button style={styles.smallBtn} onClick={refresh}>
            Refresh
          </button>
          <button style={{ ...styles.smallBtn, background: "#ffe6e6", borderColor: "#ffcccc" }} onClick={clearAll}>
            Clear
          </button>
        </div>
      </div>

      <div style={styles.ratingSummary}>
        <div style={styles.summaryBox}>
          <div style={styles.summaryLabel}>Average</div>
          <div style={styles.summaryValue}>{avg.toFixed(2)} / 5</div>
          <div style={styles.summaryStars}>{"★".repeat(Math.round(avg)) + "☆".repeat(5 - Math.round(avg))}</div>
        </div>
        <div style={styles.summaryBox}>
          <div style={styles.summaryLabel}>Total Reviews</div>
          <div style={styles.summaryValue}>{count}</div>
        </div>
      </div>

      {reviews.length === 0 ? (
        <div style={styles.dirEmpty}>No reviews yet.</div>
      ) : (
        <div style={styles.dirList}>
          {reviews
            .slice()
            .reverse()
            .map((r) => (
              <div key={r.id} style={styles.reviewItem}>
                <div style={styles.reviewTop}>
                  <b>{r.name}</b>
                  <span style={styles.reviewStars}>{"★".repeat(r.stars) + "☆".repeat(5 - r.stars)}</span>
                </div>
                {r.comment ? <div style={styles.reviewComment}>{r.comment}</div> : <div style={styles.reviewCommentMuted}>No comment.</div>}
                <div style={styles.dirTime}>{new Date(r.createdAt).toLocaleString()}</div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

/* ================= CHAT BOT (NUMBER-BASED OPTIONS) ================= */

const BOT = {
  AWAITING_INTENT: "AWAITING_INTENT",

  ORDER_ITEM: "ORDER_ITEM",
  ORDER_QTY: "ORDER_QTY",
  ORDER_DELIVERYTYPE: "ORDER_DELIVERYTYPE",
  ORDER_LOCATION: "ORDER_LOCATION",

  ORDER_LANDMARK_CHOICE: "ORDER_LANDMARK_CHOICE",
  ORDER_LANDMARK_TEXT: "ORDER_LANDMARK_TEXT",

  ORDER_DISTANCE: "ORDER_DISTANCE",
  ORDER_NAME: "ORDER_NAME",
  ORDER_PHONE: "ORDER_PHONE",
  ORDER_PAYMENT: "ORDER_PAYMENT",
  ORDER_CONFIRM: "ORDER_CONFIRM",
};

function Chat({ business }) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: promptChoices(`Hi! Welcome to ${business.name}.\nWhat do you need?`, [
        { n: 1, label: "Menu" },
        { n: 2, label: "Delivery info" },
        { n: 3, label: "Hours" },
        { n: 4, label: "Order now" },
      ]),
    },
  ]);

  const [step, setStep] = useState(BOT.AWAITING_INTENT);
  const [draft, setDraft] = useState({
    itemId: "",
    qty: 1,
    deliveryType: "",
    location: "",
    landmark: "",
    distanceKm: null,
    customerName: "",
    phone: "",
    payment: "",
  });

  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const menuChoiceText = useMemo(() => {
    return promptChoices("Choose an item:", [
      { n: 1, label: "(A) Chicken Pastil with Egg and Cucumber — ₱70" },
      { n: 2, label: "(B) Chicken Pastil (No Egg, with Cucumber) — ₱50" },
      { n: 3, label: "(C) Customized Chicken Pastil — ₱70" },
    ]);
  }, []);

  const menuPretty = useMemo(() => {
    return business.menu.map((m) => `(${m.id}) ${m.name} — ${peso(m.price)}`).join("\n");
  }, [business.menu]);

  function addBot(text) {
    setMessages((prev) => [...prev, { role: "assistant", content: text }]);
  }
  function addUser(text) {
    setMessages((prev) => [...prev, { role: "user", content: text }]);
  }

  function startOrder() {
    setDraft({
      itemId: "",
      qty: 1,
      deliveryType: "",
      location: "",
      landmark: "",
      distanceKm: null,
      customerName: "",
      phone: "",
      payment: "",
    });
    setStep(BOT.ORDER_ITEM);
    addBot(`Order start.\n\n${menuChoiceText}`);
  }

  function handleIntent(text) {
    const choice = getChoiceNumber(text);
    if (choice === 1) {
      return addBot(`Here is our menu:\n\n${menuPretty}\n\nReply 4 to order.`);
    }
    if (choice === 2) {
      return addBot(`Delivery info:\n${business.contact.deliveryPolicy}\n${business.contact.deliveryMinimum}\n\nReply 4 to order.`);
    }
    if (choice === 3) {
      return addBot(`Store hours: ${business.contact.hours}\nCut-off: ${business.contact.cutoffTime}`);
    }
    if (choice === 4) {
      return startOrder();
    }

    return addBot(
      invalidChoiceMessage([
        { n: 1, label: "Menu" },
        { n: 2, label: "Delivery info" },
        { n: 3, label: "Hours" },
        { n: 4, label: "Order now" },
      ])
    );
  }

  function continueAfterLandmark(landmarkValue) {
    setDraft((d) => ({ ...d, landmark: landmarkValue }));

    const wantsDelivery = (draft.deliveryType || "") === "DELIVERY";
    const freeCheck = computeDeliveryFee({
      feeConfig: business.deliveryFee,
      deliveryType: wantsDelivery ? "DELIVERY" : "PICKUP",
      place: draft.location,
      distanceKm: null,
    });

    if (wantsDelivery && freeCheck !== 0) {
      setStep(BOT.ORDER_DISTANCE);
      return addBot(`Estimated distance from NU-D/SM Dasma (in km)?\nType a number (example: 3 or 7.5)`);
    }

    setDraft((d) => ({ ...d, distanceKm: null }));
    setStep(BOT.ORDER_NAME);
    return addBot(`Customer name?`);
  }

  function handleFlow(text) {
    // 1) ITEM
    if (step === BOT.ORDER_ITEM) {
      const choice = getChoiceNumber(text);
      const map = { 1: "A", 2: "B", 3: "C" };
      const itemId = map[choice];

      if (!itemId) {
        return addBot(
          invalidChoiceMessage([
            { n: 1, label: "Item A (with egg) — ₱70" },
            { n: 2, label: "Item B (no egg) — ₱50" },
            { n: 3, label: "Item C (custom) — ₱70" },
          ])
        );
      }

      setDraft((d) => ({ ...d, itemId }));
      setStep(BOT.ORDER_QTY);
      return addBot(`Quantity? Type a number (example: 1, 2, 3)`);
    }

    // 2) QTY
    if (step === BOT.ORDER_QTY) {
      const qty = parseQty(text);
      if (!qty) return addBot(`Please type a valid quantity (example: 2).`);
      setDraft((d) => ({ ...d, qty }));
      setStep(BOT.ORDER_DELIVERYTYPE);
      return addBot(
        promptChoices("Pickup or Delivery?", [
          { n: 1, label: "Pickup" },
          { n: 2, label: "Delivery" },
        ])
      );
    }

    // 3) PICKUP/DELIVERY
    if (step === BOT.ORDER_DELIVERYTYPE) {
      const choice = getChoiceNumber(text);
      const choices = [
        { n: 1, value: "PICKUP", label: "Pickup" },
        { n: 2, value: "DELIVERY", label: "Delivery" },
      ];
      const picked = choices.find((c) => c.n === choice);
      if (!picked) return addBot(invalidChoiceMessage(choices));

      setDraft((d) => ({ ...d, deliveryType: picked.value }));
      setStep(BOT.ORDER_LOCATION);

      return addBot(
        picked.value === "PICKUP"
          ? `Pickup location?\nType the meetup place (example: "NU-D Gate" / "SM Dasma Main Entrance")`
          : `Delivery address?\nType your full address (house/unit, street, barangay, city).`
      );
    }

    // 4) LOCATION (free text)
    if (step === BOT.ORDER_LOCATION) {
      const loc = String(text || "").trim();
      if (loc.length < 5) return addBot(`Please type a complete location/address.`);
      setDraft((d) => ({ ...d, location: loc }));
      setStep(BOT.ORDER_LANDMARK_CHOICE);
      return addBot(
        promptChoices("Do you have a nearby landmark?", [
          { n: 1, label: "Yes (I will type it)" },
          { n: 2, label: "No" },
        ])
      );
    }

    // 5) LANDMARK YES/NO
    if (step === BOT.ORDER_LANDMARK_CHOICE) {
      const choice = getChoiceNumber(text);
      if (choice === 1) {
        setStep(BOT.ORDER_LANDMARK_TEXT);
        return addBot(`Okay, type your landmark (example: Near Jollibee / Beside Barangay Hall).`);
      }
      if (choice === 2) {
        return continueAfterLandmark("");
      }
      return addBot(
        invalidChoiceMessage([
          { n: 1, label: "Yes (type landmark)" },
          { n: 2, label: "No" },
        ])
      );
    }

    // 6) LANDMARK TEXT (free text)
    if (step === BOT.ORDER_LANDMARK_TEXT) {
      const lm = String(text || "").trim();
      if (lm.length < 2) return addBot(`Please type a valid landmark.`);
      return continueAfterLandmark(lm);
    }

    // 7) DISTANCE (number if needed)
    if (step === BOT.ORDER_DISTANCE) {
      const t = String(text || "").trim().replace(",", ".");
      const n = Number(t);
      if (!Number.isFinite(n) || n < 0) return addBot(`Please type a valid km number (example: 4 or 7.5).`);
      setDraft((d) => ({ ...d, distanceKm: n }));
      setStep(BOT.ORDER_NAME);
      return addBot(`Customer name?`);
    }

    // 8) NAME (free text)
    if (step === BOT.ORDER_NAME) {
      const name = String(text || "").trim();
      if (name.length < 2) return addBot(`Please type your name.`);
      setDraft((d) => ({ ...d, customerName: name }));
      setStep(BOT.ORDER_PHONE);
      return addBot(`Contact number? (example: 09XXXXXXXXX)`);
    }

    // 9) PHONE (free text but validate)
    if (step === BOT.ORDER_PHONE) {
      if (!isPhoneLike(text)) return addBot(`Please type a valid phone number.`);
      setDraft((d) => ({ ...d, phone: String(text || "").trim() }));
      setStep(BOT.ORDER_PAYMENT);
      return addBot(
        promptChoices("Payment method?", [
          { n: 1, label: "Cash" },
          { n: 2, label: "GCash" },
        ])
      );
    }

    // 10) PAYMENT (1/2)
    if (step === BOT.ORDER_PAYMENT) {
      const choice = getChoiceNumber(text);
      const choices = [
        { n: 1, value: "Cash", label: "Cash" },
        { n: 2, value: "GCash", label: "GCash" },
      ];
      const picked = choices.find((c) => c.n === choice);
      if (!picked) return addBot(invalidChoiceMessage(choices));

      const item = business.menu.find((m) => m.id === draft.itemId);
      const subtotal = computeSubtotal(business.menu, draft.itemId, draft.qty);

      const deliveryFee = computeDeliveryFee({
        feeConfig: business.deliveryFee,
        deliveryType: draft.deliveryType,
        place: draft.location,
        distanceKm: draft.deliveryType === "DELIVERY" ? draft.distanceKm : null,
      });

      const total = deliveryFee == null ? null : subtotal + deliveryFee;

      const preview =
        `Please confirm your order:\n` +
        `• Item: (${draft.itemId}) ${item?.name || ""}\n` +
        `• Qty: ${draft.qty}\n` +
        `• Type: ${draft.deliveryType}\n` +
        `• Location: ${draft.location}\n` +
        `• Landmark: ${draft.landmark || "—"}\n` +
        `• Name: ${draft.customerName}\n` +
        `• Phone: ${draft.phone}\n` +
        `• Payment: ${picked.value}\n` +
        `• Subtotal: ${peso(subtotal)}\n` +
        `• Delivery fee: ${deliveryFee == null ? "To be calculated" : peso(deliveryFee)}\n` +
        `• Total: ${total == null ? "To be calculated" : peso(total)}\n\n` +
        promptChoices("Confirm order?", [
          { n: 1, label: "Confirm" },
          { n: 2, label: "Cancel" },
        ]);

      setDraft((d) => ({ ...d, payment: picked.value }));
      setStep(BOT.ORDER_CONFIRM);
      return addBot(preview);
    }

    // 11) CONFIRM (1/2)
    if (step === BOT.ORDER_CONFIRM) {
      const choice = getChoiceNumber(text);

      if (choice === 2) {
        setStep(BOT.AWAITING_INTENT);
        return addBot(`Cancelled.\n\n${promptChoices("What do you need next?", [
          { n: 1, label: "Menu" },
          { n: 2, label: "Delivery info" },
          { n: 3, label: "Hours" },
          { n: 4, label: "Order now" },
        ])}`);
      }

      if (choice !== 1) {
        return addBot(
          invalidChoiceMessage([
            { n: 1, label: "Confirm" },
            { n: 2, label: "Cancel" },
          ])
        );
      }

      // Save order locally
      const item = business.menu.find((m) => m.id === draft.itemId);
      const subtotal = computeSubtotal(business.menu, draft.itemId, draft.qty);
      const deliveryFee = computeDeliveryFee({
        feeConfig: business.deliveryFee,
        deliveryType: draft.deliveryType,
        place: draft.location,
        distanceKm: draft.deliveryType === "DELIVERY" ? draft.distanceKm : null,
      });
      const total = deliveryFee == null ? null : subtotal + deliveryFee;

      const saved = {
        id: nowId("ORD"),
        createdAt: Date.now(),
        delivered: false,
        deliveredAt: null,

        itemId: draft.itemId,
        itemName: item?.name || "",
        qty: draft.qty,
        deliveryType: draft.deliveryType,
        location: draft.location,
        landmark: draft.landmark,
        distanceKm: draft.distanceKm,
        customerName: draft.customerName,
        phone: draft.phone,
        payment: draft.payment,
        subtotal,
        deliveryFee,
        total,
      };

      const list = loadList(ORDERS_KEY);
      list.push(saved);
      saveList(ORDERS_KEY, list);

      setStep(BOT.AWAITING_INTENT);
      return addBot(
        `Confirmed! Your order has been received.\nOrder ID: ${saved.id}\n\n` +
          promptChoices("What do you need next?", [
            { n: 1, label: "Menu" },
            { n: 2, label: "Delivery info" },
            { n: 3, label: "Hours" },
            { n: 4, label: "Order now" },
          ])
      );
    }

    // fallback
    addBot("Sorry, I didn't understand. Please reply with a number for options.");
  }

  function send() {
    const text = input.trim();
    if (!text) return;
    addUser(text);
    setInput("");

    if (step === BOT.AWAITING_INTENT) return handleIntent(text);
    return handleFlow(text);
  }

  return (
    <div style={styles.chatBox}>
      <div style={styles.chatBody} ref={scrollRef}>
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              ...styles.bubble,
              ...(m.role === "user" ? styles.userBubble : styles.botBubble),
            }}
          >
            {m.content}
          </div>
        ))}
      </div>

      <div style={styles.chatInputRow}>
        <input
          style={styles.chatInput}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message…"
          onKeyDown={(e) => e.key === "Enter" && send()}
        />
        <button style={styles.sendBtn} onClick={send}>
          Send
        </button>
      </div>
    </div>
  );
}

/* ================= SMALL UI ================= */

function Info({ label, value }) {
  return (
    <div style={styles.infoLine}>
      <span style={styles.k}>{label}</span>
      <span style={styles.v}>{value}</span>
    </div>
  );
}

/* ================= STYLES ================= */

const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(180deg, #ffffff, #f6f6f6)",
    padding: 18,
    fontFamily: "system-ui, sans-serif",
    color: "#1a1a1a",
  },
  wrapper: {
    maxWidth: 1200,
    margin: "0 auto",
    display: "grid",
    gridTemplateColumns: "1.2fr 0.8fr",
    gap: 18,
  },

  left: {
    borderRadius: 18,
    padding: 14,
    background: "#ffffff",
    border: "1px solid #e6e6e6",
    display: "flex",
    flexDirection: "column",
    gap: 14,
  },

  heroWrap: {
    width: "100%",
    borderRadius: 18,
    overflow: "hidden",
    border: "1px solid #e6e6e6",
    background: "#fff",
  },
  heroImage: {
    width: "100%",
    height: "auto",
    display: "block",
  },

  gridTwo: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 14,
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e6e6e6",
    borderRadius: 18,
    padding: 14,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },

  adminCard: {
    background: "#ffffff",
    border: "1px solid #e6e6e6",
    borderRadius: 18,
    padding: 14,
    display: "flex",
    flexDirection: "column",
    gap: 10,
    minHeight: 260,
  },

  cardTitle: { fontWeight: 900, color: "#3a2a1a" },
  smallText: { fontSize: 12, color: "#6b6b6b" },

  infoLine: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    fontSize: 12,
    background: "#fafafa",
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid #eeeeee",
  },
  k: { color: "#6b4a2d", fontWeight: 800 },
  v: { color: "#1a1a1a", textAlign: "right" },

  fbBtn: {
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    background: "linear-gradient(135deg, #b3261e, #ff7043)",
    color: "#fff",
    fontWeight: 900,
    textDecoration: "none",
    textAlign: "center",
    border: "none",
  },

  menuItem: {
    background: "#fffdf9",
    border: "1px solid #eee5d8",
    padding: 12,
    borderRadius: 14,
  },
  menuRow: {
    display: "flex",
    justifyContent: "space-between",
    fontWeight: 900,
    gap: 10,
  },
  menuName: { color: "#1a1a1a", fontSize: 12 },
  menuPrice: { color: "#b3261e" },
  menuNote: { fontSize: 11, color: "#6b4a2d", opacity: 0.8 },

  input: { padding: 12, borderRadius: 12, border: "1px solid #e6e6e6", outline: "none" },
  textarea: { padding: 12, borderRadius: 12, border: "1px solid #e6e6e6", outline: "none", resize: "vertical" },
  primaryBtn: {
    padding: 12,
    borderRadius: 12,
    border: "none",
    background: "linear-gradient(135deg, #d84315, #ff7043)",
    color: "#fff",
    fontWeight: 900,
    cursor: "pointer",
  },
  savedMsg: { fontSize: 12, fontWeight: 800, color: "#1a1a1a" },

  starsRow: { display: "flex", gap: 8, alignItems: "center" },
  starBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    border: "1px solid #e6e6e6",
    cursor: "pointer",
    fontSize: 18,
    lineHeight: "40px",
    textAlign: "center",
    background: "#fff",
  },
  starActive: { background: "#fff1e2", borderColor: "#ead7c2" },
  starInactive: { background: "#fff" },

  right: {
    borderRadius: 18,
    background: "#ffffff",
    border: "1px solid #e6e6e6",
    display: "flex",
    flexDirection: "column",
    minHeight: 640,
    overflow: "hidden",
  },
  chatHeader: { padding: 14, borderBottom: "1px solid #e6e6e6" },
  chatTitle: { fontWeight: 900, color: "#1a1a1a" },
  chatSub: { fontSize: 12, color: "#6b6b6b" },

  chatBox: { display: "flex", flexDirection: "column", height: "100%" },
  chatBody: {
    padding: 12,
    flex: 1,
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    gap: 10,
    background: "#fff",
    maxHeight: 520, // a bit taller so input is visible earlier
  },
  bubble: {
    padding: "10px 12px",
    borderRadius: 14,
    maxWidth: "92%",
    whiteSpace: "pre-wrap",
    border: "1px solid #eaeaea",
  },
  userBubble: { alignSelf: "flex-end", background: "#ffcc80", fontWeight: 800 },
  botBubble: { alignSelf: "flex-start", background: "#fff1e2" },

  chatInputRow: {
    display: "flex",
    gap: 10,
    padding: 12,
    borderTop: "1px solid #e6e6e6",
    background: "#fff",
  },
  chatInput: { flex: 1, padding: 12, borderRadius: 14, border: "1px solid #e6e6e6", outline: "none" },
  sendBtn: {
    padding: "12px 16px",
    borderRadius: 14,
    border: "none",
    background: "linear-gradient(135deg, #d84315, #ff7043)",
    color: "#fff",
    fontWeight: 900,
    cursor: "pointer",
  },

  ownerRow: { display: "flex", justifyContent: "flex-end" },
  ownerBtn: {
    padding: "8px 10px",
    borderRadius: 10,
    border: "1px solid #e6e6e6",
    background: "#fafafa",
    fontWeight: 800,
    cursor: "pointer",
    fontSize: 12,
    opacity: 0.75,
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,.35)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    zIndex: 9999,
  },
  modal: {
    width: "min(1100px, 100%)",
    maxHeight: "85vh",
    overflow: "auto",
    background: "#fff",
    borderRadius: 18,
    border: "1px solid #e6e6e6",
    boxShadow: "0 18px 50px rgba(0,0,0,.25)",
  },
  modalHead: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: 14, borderBottom: "1px solid #e6e6e6" },
  modalTitle: { fontWeight: 900, color: "#1a1a1a" },
  modalClose: { border: "1px solid #e6e6e6", background: "#fafafa", borderRadius: 10, padding: "6px 10px", cursor: "pointer", fontWeight: 900 },
  modalBody: { padding: 14 },
  modalInput: { width: "100%", padding: 12, borderRadius: 12, border: "1px solid #e6e6e6", marginTop: 10, outline: "none" },
  modalBtn: { marginTop: 10, padding: 12, borderRadius: 12, border: "none", background: "linear-gradient(135deg, #d84315, #ff7043)", color: "#fff", fontWeight: 900, cursor: "pointer" },
  errorText: { color: "#b3261e", marginTop: 8, fontSize: 12, fontWeight: 800 },
  smallHint: { marginTop: 10, fontSize: 12, color: "#6b6b6b" },
  modalActions: { display: "flex", gap: 8, justifyContent: "flex-end", marginBottom: 10 },
  smallBtn: { padding: "8px 10px", borderRadius: 10, border: "1px solid #e6e6e6", background: "#fafafa", fontWeight: 800, cursor: "pointer" },

  ownerGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 },

  dirHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 },
  dirBtns: { display: "flex", gap: 8 },
  dirEmpty: { fontSize: 12, color: "#6b6b6b" },
  dirList: { display: "flex", flexDirection: "column", gap: 10 },
  dirItem: { border: "1px solid #eeeeee", background: "#fafafa", borderRadius: 14, padding: 12 },
  dirTop: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 },
  dirLine: { fontSize: 12, display: "flex", gap: 6, flexWrap: "wrap" },
  dirTime: { fontSize: 11, color: "#6b6b6b", marginTop: 6 },

  statusRow: { display: "flex", alignItems: "center", gap: 10 },
  statusPill: { fontSize: 11, fontWeight: 900, padding: "4px 8px", borderRadius: 999, border: "1px solid #e6e6e6" },
  statusPending: { background: "#fff", color: "#1a1a1a" },
  statusDelivered: { background: "#eaffea", borderColor: "#b7f0b7", color: "#0a6a0a" },
  switchWrap: { display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 800, cursor: "pointer" },
  switchText: { color: "#1a1a1a" },

  ratingSummary: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  summaryBox: { border: "1px solid #eeeeee", background: "#fafafa", borderRadius: 14, padding: 12 },
  summaryLabel: { fontSize: 12, color: "#6b6b6b", fontWeight: 800 },
  summaryValue: { fontSize: 22, fontWeight: 900, color: "#1a1a1a" },
  summaryStars: { fontSize: 14, marginTop: 4 },

  reviewItem: { border: "1px solid #eeeeee", background: "#fafafa", borderRadius: 14, padding: 12 },
  reviewTop: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 },
  reviewStars: { fontWeight: 900 },
  reviewComment: { fontSize: 12, marginTop: 8 },
  reviewCommentMuted: { fontSize: 12, marginTop: 8, color: "#6b6b6b" },
};
