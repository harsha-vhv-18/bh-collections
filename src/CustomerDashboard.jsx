import { useEffect, useState } from "react";
import "./App.css";
import { supabase } from "./lib/supabase";
import PlaceOrder from "./PlaceOrder";

const menuItems = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "place-order", label: "Place New Order", icon: "+" },
  { id: "orders", label: "My Orders", icon: "▣" },
  { id: "appointments", label: "Appointments", icon: "▦" },
  { id: "designs", label: "Design Gallery", icon: "✿" },
  { id: "measurements", label: "Measurements", icon: "⌁" },
  { id: "profile", label: "My Profile", icon: "♙" },
  { id: "payments", label: "Payments", icon: "₹" },
  { id: "notifications", label: "Notifications", icon: "♧" },
  { id: "complaints", label: "Complaints", icon: "?" },
];

const designCategories = [
  "All Designs",
  "Blouse Designs",
  "Embroidery",
  "Neck Designs",
  "Sleeve Designs",
];

const pageInfo = {
  overview: {
    title: "Welcome to Your Dashboard",
    description: "Manage your BH COLLECTIONS experience in one place.",
  },
  "place-order": {
    title: "Place New Order",
    description: "Choose your tailoring services and submit an order request.",
  },
  orders: {
    title: "My Orders",
    description: "View and track your tailoring orders.",
  },
  appointments: {
    title: "My Appointments",
    description: "Book and manage your shop visits.",
  },
  designs: {
    title: "Design Gallery",
    description: "Explore beautiful pre-designed creations.",
  },
  measurements: {
    title: "My Measurements",
    description: "Save and manage multiple measurement profiles.",
  },
  profile: {
    title: "My Profile",
    description: "Manage your personal information and saved addresses.",
  },
  payments: {
    title: "Payments & Invoices",
    description: "View quotations, invoices and payment records.",
  },
  notifications: {
    title: "Notifications",
    description: "Stay updated about your orders and appointments.",
  },
  complaints: {
    title: "Help & Support",
    description: "Submit complaints and follow up on support requests.",
  },
};

const cardStyle = {
  padding: "20px",
  border: "1px solid var(--border-color, #eadbd8)",
  borderRadius: "12px",
  background: "var(--card-bg, var(--surface-bg, #fff))",
  color: "var(--text-primary, #333)",
  marginBottom: "15px",
};

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  border: "1px solid #dfc9ce",
  borderRadius: "8px",
  background: "var(--input-bg, var(--card-bg, #fff))",
  color: "var(--text-primary, #333)",
  fontSize: "14px",
  fontFamily: "inherit",
};

const labelStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "7px",
  color: "#713b4b",
  fontSize: "13px",
  fontWeight: 600,
};

function getDesignImageUrl(imageUrl) {
  if (!imageUrl) return null;

  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;

  const { data } = supabase.storage
    .from("design-images")
    .getPublicUrl(imageUrl);

  return data.publicUrl;
}

function formatOrderStatus(status) {
  if (!status) return "Status unavailable";

  return String(status)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatOrderDate(date) {
  if (!date) return "Not scheduled";

  const parsedDate = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) return "Not scheduled";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatCreatedDate(date) {
  if (!date) return "Date unavailable";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "Date unavailable";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(time) {
  if (!time) return "Not specified";

  const [hours, minutes] = String(time).split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);

  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatOrderPrice(price) {
  if (price === null || price === undefined) {
    return "Price to be confirmed";
  }

  const amount = Number(price);

  if (!Number.isFinite(amount)) return "Price unavailable";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatPriority(priority) {
  if (!priority) return "Not specified";

  return String(priority)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDeliveryAddress(order) {
  return [
    order.delivery_full_address,
    order.delivery_city,
    order.delivery_state,
    order.delivery_postal_code,
  ]
    .filter(Boolean)
    .join(", ");
}

function getAppointmentDateTime(appointment) {
  if (!appointment.requested_date || !appointment.requested_time) {
    return null;
  }

  const time = String(appointment.requested_time).slice(0, 8);

  return new Date(
    `${appointment.requested_date}T${time}+05:30`
  );
}

function canCancelAppointment(appointment) {
  if (
    !["pending", "confirmed"].includes(
      String(appointment.status || "").toLowerCase()
    )
  ) {
    return false;
  }

  const appointmentDate = getAppointmentDateTime(appointment);

  if (!appointmentDate) return false;

  return appointmentDate.getTime() - Date.now() > 24 * 60 * 60 * 1000;
}

const emptyAddressForm = {
  address_type: "home",
  full_address: "",
  city: "",
  state: "",
  postal_code: "",
  is_default: false,
};

const emptyMeasurementForm = {
  profile_name: "Blouse",
  measurement_name: "",
  measurement_value: "",
  notes: "",
};

function CustomerDashboard({ customerName = "Customer", onLogout }) {
  const [activePage, setActivePage] = useState(() => {
    const page = window.history.state?.bhCustomerPage;
    return pageInfo[page] ? page : "overview";
  });

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem("bh-customer-theme") === "dark"
        ? "dark"
        : "light";
    } catch {
      return "light";
    }
  });
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedDesignCategory, setSelectedDesignCategory] =
    useState("All Designs");
  const [designSearch, setDesignSearch] = useState("");

  const [designs, setDesigns] = useState([]);
  const [isLoadingDesigns, setIsLoadingDesigns] = useState(false);
  const [designError, setDesignError] = useState("");
  const [requiresLogin, setRequiresLogin] = useState(false);
  const [selectedDesign, setSelectedDesign] = useState(null);

  const [dashboardStats, setDashboardStats] = useState({
    activeOrders: 0,
    appointments: 0,
    pendingPayments: null,
  });

  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState("");
  const [recentOrders, setRecentOrders] = useState([]);
  const [isLoadingRecentOrders, setIsLoadingRecentOrders] = useState(false);
  const [recentOrdersError, setRecentOrdersError] = useState("");

  const [myOrders, setMyOrders] = useState([]);
  const [isLoadingMyOrders, setIsLoadingMyOrders] = useState(false);
  const [myOrdersError, setMyOrdersError] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [orderItemsByOrder, setOrderItemsByOrder] = useState({});
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [orderPriorityFilter, setOrderPriorityFilter] = useState("all");

  const [customerProfile, setCustomerProfile] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    additional_phone: "",
    new_email: "",
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [addresses, setAddresses] = useState([]);
  const [isLoadingAddresses, setIsLoadingAddresses] = useState(false);
  const [addressError, setAddressError] = useState("");
  const [addressMessage, setAddressMessage] = useState("");
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState(emptyAddressForm);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [deletingAddressId, setDeletingAddressId] = useState(null);
  const [defaultAddressId, setDefaultAddressId] = useState(null);

  // Appointments
  const [appointments, setAppointments] = useState([]);
  const [isLoadingAppointments, setIsLoadingAppointments] = useState(false);
  const [appointmentError, setAppointmentError] = useState("");
  const [appointmentMessage, setAppointmentMessage] = useState("");
  const [appointmentForm, setAppointmentForm] = useState({
    requested_date: "",
    requested_time: "",
  });
  const [isSavingAppointment, setIsSavingAppointment] = useState(false);
  const [cancellingAppointmentId, setCancellingAppointmentId] = useState(null);

  // Measurements
  const [measurements, setMeasurements] = useState([]);
  const [isLoadingMeasurements, setIsLoadingMeasurements] = useState(false);
  const [measurementError, setMeasurementError] = useState("");
  const [measurementMessage, setMeasurementMessage] = useState("");
  const [measurementForm, setMeasurementForm] =
    useState(emptyMeasurementForm);
  const [editingMeasurementId, setEditingMeasurementId] = useState(null);
  const [isSavingMeasurement, setIsSavingMeasurement] = useState(false);
  const [completeProfileName, setCompleteProfileName] = useState("");
  const [completeProfileNotes, setCompleteProfileNotes] = useState("");
  const [completeProfileValues, setCompleteProfileValues] = useState({
    Bust: "", Waist: "", Shoulder: "", "Blouse Length": "",
    Armhole: "", "Sleeve Length": "", "Front Neck Depth": "", "Back Neck Depth": "",
  });

  // Payments
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [isLoadingPayments, setIsLoadingPayments] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [paymentForm, setPaymentForm] = useState({
    order_id: "",
    amount: "",
    payment_method: "UPI",
    transaction_id: "",
  });
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [notificationError, setNotificationError] = useState("");

  // Complaints
  const [complaints, setComplaints] = useState([]);
  const [isLoadingComplaints, setIsLoadingComplaints] = useState(false);
  const [complaintError, setComplaintError] = useState("");
  const [complaintMessage, setComplaintMessage] = useState("");
  const [complaintForm, setComplaintForm] = useState({
    order_id: "",
    subject: "",
    description: "",
    photos: [],
  });
  const [isSavingComplaint, setIsSavingComplaint] = useState(false);

  const currentPage = pageInfo[activePage];

  useEffect(() => {
    try {
      window.localStorage.setItem("bh-customer-theme", theme);
    } catch (error) {
      console.warn("Unable to save theme preference:", error);
    }
  }, [theme]);

  function refreshCurrentPage() {
    setRefreshKey((previous) => previous + 1);
  }

  function navigateToPage(page) {
    setIsMobileMenuOpen(false);
    if (!pageInfo[page] || page === activePage) return;

    window.history.pushState(
      { ...window.history.state, bhCustomerPage: page },
      "",
      window.location.pathname +
        window.location.search +
        `#${page}`
    );

    setActivePage(page);
  }

  useEffect(() => {
    if (!window.history.state?.bhCustomerPage) {
      window.history.replaceState(
        { ...window.history.state, bhCustomerPage: "overview" },
        "",
        window.location.href
      );
    }

    function handlePopState(event) {
      const page = event.state?.bhCustomerPage;
      setActivePage(pageInfo[page] ? page : "overview");
    }

    window.addEventListener("popstate", handlePopState);

    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  async function getCurrentUser() {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) throw error;
    if (!user) throw new Error("Please sign in again.");

    return user;
  }

  // OVERVIEW
  useEffect(() => {
    if (activePage !== "overview") return;

    let mounted = true;

    async function loadOverview() {
      setIsLoadingStats(true);
      setIsLoadingRecentOrders(true);
      setStatsError("");
      setRecentOrdersError("");

      try {
        const user = await getCurrentUser();

        const { data: orders, error: ordersError } = await supabase
          .from("orders")
          .select(
            "id, order_number, status, priority, requested_completion_date, requested_completion_at, confirmed_completion_date, estimated_price, final_price, created_at"
          )
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false });

        if (ordersError) throw ordersError;

        const { data: appointmentData, error: appointmentFetchError } =
          await supabase
            .from("appointments")
            .select("id")
            .eq("customer_id", user.id);

        if (appointmentFetchError) throw appointmentFetchError;

        const customerOrders = orders || [];
        const activeOrders = customerOrders.filter(
          (order) =>
            !["completed", "cancelled"].includes(
              String(order.status || "").toLowerCase()
            )
        );

        const orderIds = customerOrders.map((order) => order.id);
        let invoiceData = [];

        if (orderIds.length) {
          const { data, error } = await supabase
            .from("invoices")
            .select("order_id, balance_amount")
            .in("order_id", orderIds);

          if (error) throw error;
          invoiceData = data || [];
        }

        const pendingPayments = invoiceData.reduce(
          (total, invoice) =>
            total + Math.max(0, Number(invoice.balance_amount || 0)),
          0
        );

        if (mounted) {
          setDashboardStats({
            activeOrders: activeOrders.length,
            appointments: (appointmentData || []).length,
            pendingPayments: invoiceData.length ? pendingPayments : null,
          });

          setRecentOrders(customerOrders.slice(0, 5));
        }
      } catch (error) {
        const previewError =
          import.meta.env.DEV &&
          error?.name === "AuthSessionMissingError";

        if (!previewError) {
          console.error("Overview loading error:", error);
          if (mounted) {
            setStatsError("Unable to load dashboard information.");
            setRecentOrdersError("Unable to load recent orders.");
          }
        }
      } finally {
        if (mounted) {
          setIsLoadingStats(false);
          setIsLoadingRecentOrders(false);
        }
      }
    }

    loadOverview();

    return () => {
      mounted = false;
    };
  }, [activePage, refreshKey]);

  // ORDERS
  useEffect(() => {
    if (activePage !== "orders") return;

    let mounted = true;

    async function loadOrders() {
      setIsLoadingMyOrders(true);
      setMyOrdersError("");

      try {
        const user = await getCurrentUser();

        const { data, error } = await supabase
          .from("orders")
          .select(`
            id,
            order_number,
            status,
            priority,
            requested_completion_date,
            requested_completion_at,
            confirmed_completion_date,
            estimated_price,
            final_price,
            handover_method,
            customer_instructions,
            quotation_approved,
            delivery_address_id,
            delivery_address_type,
            delivery_full_address,
            delivery_city,
            delivery_state,
            delivery_postal_code,
            created_at
          `)
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        const orders = data || [];
        const orderIds = orders.map((order) => order.id);
        let itemRows = [];
        if (orderIds.length) {
          const { data: rows, error: itemsError } = await supabase
            .from("order_items")
            .select("id, order_id, service_id, design_id, quantity, item_instructions, unit_price, line_total, created_at")
            .in("order_id", orderIds)
            .order("created_at", { ascending: true });
          if (itemsError) throw itemsError;
          itemRows = rows || [];
        }
        const serviceIds = [...new Set(itemRows.map((row) => row.service_id).filter(Boolean))];
        const designIds = [...new Set(itemRows.map((row) => row.design_id).filter(Boolean))];
        let serviceMap = {};
        let designMap = {};
        if (serviceIds.length) {
          const { data: rows, error: serviceError } = await supabase
            .from("services").select("id, name").in("id", serviceIds);
          if (serviceError) throw serviceError;
          serviceMap = Object.fromEntries((rows || []).map((row) => [row.id, row.name]));
        }
        if (designIds.length) {
          const { data: rows, error: designError } = await supabase
            .from("designs").select("id, title, category").in("id", designIds);
          if (designError) throw designError;
          designMap = Object.fromEntries((rows || []).map((row) => [row.id, row]));
        }
        const groupedItems = {};
        itemRows.forEach((row) => {
          if (!groupedItems[row.order_id]) groupedItems[row.order_id] = [];
          groupedItems[row.order_id].push({
            ...row,
            service_name: serviceMap[row.service_id] || "Service",
            design_title: designMap[row.design_id]?.title || "Design",
            design_category: designMap[row.design_id]?.category || "",
          });
        });

        if (mounted) {
          setMyOrders(orders);
          setOrderItemsByOrder(groupedItems);
        }
      } catch (error) {
        console.error("Orders loading error:", error);

        if (mounted) {
          setMyOrdersError(error.message || "Unable to load your orders.");
        }
      } finally {
        if (mounted) setIsLoadingMyOrders(false);
      }
    }

    loadOrders();

    return () => {
      mounted = false;
    };
  }, [activePage, refreshKey]);

  // PROFILE AND ADDRESS BOOK
  useEffect(() => {
    if (activePage !== "profile") return;

    let mounted = true;

    async function loadProfile() {
      setIsLoadingProfile(true);
      setIsLoadingAddresses(true);
      setProfileError("");
      setAddressError("");
      setAddressMessage("");

      try {
        const user = await getCurrentUser();

        const { data: profile, error: profileFetchError } =
          await supabase
            .from("profiles")
            .select("full_name, phone, email, additional_phone")
            .eq("id", user.id)
            .maybeSingle();

        if (profileFetchError) throw profileFetchError;
        if (!profile) throw new Error("Customer profile not found.");

        const { data: addressData, error: addressFetchError } =
          await supabase
            .from("customer_addresses")
            .select(
              "id, customer_id, address_type, full_address, city, state, postal_code, is_default, created_at"
            )
            .eq("customer_id", user.id)
            .order("is_default", { ascending: false })
            .order("created_at", { ascending: false });

        if (addressFetchError) throw addressFetchError;

        if (mounted) {
          setCustomerProfile({
            ...profile,
            email: user.email || profile.email || "",
          });

          setProfileForm({
            full_name: profile.full_name || "",
            additional_phone: profile.additional_phone || "",
            new_email: "",
          });

          setAddresses(addressData || []);

          const defaultAddress = (addressData || []).find(
            (address) => address.is_default
          );

          setDefaultAddressId(defaultAddress?.id || null);
        }
      } catch (error) {
        if (mounted) setProfileError(error.message || "Unable to load profile.");
      } finally {
        if (mounted) {
          setIsLoadingProfile(false);
          setIsLoadingAddresses(false);
        }
      }
    }

    loadProfile();

    return () => {
      mounted = false;
    };
  }, [activePage, refreshKey]);

  // SAVE PROFILE
  async function handleSaveProfile(event) {
    event.preventDefault();
    setProfileError("");
    setProfileMessage("");

    const fullName = profileForm.full_name.trim();
    const additionalPhone = profileForm.additional_phone.trim();
    const newEmail = profileForm.new_email.trim();

    if (!fullName) {
      setProfileError("Please enter your full name.");
      return;
    }

    if (
      additionalPhone &&
      !/^[+]?[0-9\s-]{7,16}$/.test(additionalPhone)
    ) {
      setProfileError("Please enter a valid additional phone number.");
      return;
    }

    setIsSavingProfile(true);

    try {
      const user = await getCurrentUser();

      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName,
          additional_phone: additionalPhone || null,
        })
        .eq("id", user.id);

      if (error) throw error;

      let emailMessage = "";

      if (newEmail && newEmail.toLowerCase() !== user.email?.toLowerCase()) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: newEmail,
        });

        if (emailError) throw emailError;

        emailMessage =
          " An email verification link has been sent to your new email address. Your email changes after verification.";
      }

      setCustomerProfile((previous) => ({
        ...previous,
        full_name: fullName,
        additional_phone: additionalPhone,
      }));

      setProfileForm((previous) => ({
        ...previous,
        new_email: "",
      }));

      setProfileMessage("Profile updated successfully." + emailMessage);
    } catch (error) {
      console.error("Profile update error:", error);
      setProfileError(error.message || "Unable to update profile.");
    } finally {
      setIsSavingProfile(false);
    }
  }

  // REFRESH ADDRESS LIST
  async function refreshAddresses() {
    const user = await getCurrentUser();

    const { data, error } = await supabase
      .from("customer_addresses")
      .select(
        "id, customer_id, address_type, full_address, city, state, postal_code, is_default, created_at"
      )
      .eq("customer_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw error;

    setAddresses(data || []);

    const defaultAddress = (data || []).find(
      (address) => address.is_default
    );

    setDefaultAddressId(defaultAddress?.id || null);
  }

  function openAddAddressForm() {
    setEditingAddressId(null);
    setAddressForm({
      ...emptyAddressForm,
      is_default: addresses.length === 0,
    });
    setAddressError("");
    setAddressMessage("");
    setShowAddressForm(true);
  }

  function openEditAddressForm(address) {
    setEditingAddressId(address.id);
    setAddressForm({
      address_type: address.address_type || "home",
      full_address: address.full_address || "",
      city: address.city || "",
      state: address.state || "",
      postal_code: address.postal_code || "",
      is_default: Boolean(address.is_default),
    });
    setAddressError("");
    setAddressMessage("");
    setShowAddressForm(true);
  }

  async function handleSaveAddress(event) {
    event.preventDefault();
    setAddressError("");
    setAddressMessage("");

    const fullAddress = addressForm.full_address.trim();
    const city = addressForm.city.trim();
    const state = addressForm.state.trim();
    const postalCode = addressForm.postal_code.trim();

    if (!fullAddress || !city || !state || !postalCode) {
      setAddressError("Please complete all address fields.");
      return;
    }

    if (!/^\d{6}$/.test(postalCode)) {
      setAddressError("Please enter a valid 6-digit PIN code.");
      return;
    }

    setIsSavingAddress(true);

    try {
      const user = await getCurrentUser();

      const payload = {
        address_type: addressForm.address_type,
        full_address: fullAddress,
        city,
        state,
        postal_code: postalCode,
        is_default: Boolean(addressForm.is_default),
      };

      if (addressForm.is_default) {
        const { error } = await supabase
          .from("customer_addresses")
          .update({ is_default: false })
          .eq("customer_id", user.id);

        if (error) throw error;
      }

      if (editingAddressId) {
        const { error } = await supabase
          .from("customer_addresses")
          .update(payload)
          .eq("id", editingAddressId)
          .eq("customer_id", user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("customer_addresses")
          .insert({ ...payload, customer_id: user.id });

        if (error) throw error;
      }

      await refreshAddresses();

      setShowAddressForm(false);
      setEditingAddressId(null);
      setAddressForm(emptyAddressForm);
      setAddressMessage(
        editingAddressId
          ? "Address updated successfully."
          : "Address added successfully."
      );
    } catch (error) {
      setAddressError(error.message || "Unable to save this address.");
    } finally {
      setIsSavingAddress(false);
    }
  }

  async function handleSetDefaultAddress(addressId) {
    setAddressError("");
    setAddressMessage("");

    try {
      const user = await getCurrentUser();

      const { error: clearError } = await supabase
        .from("customer_addresses")
        .update({ is_default: false })
        .eq("customer_id", user.id);

      if (clearError) throw clearError;

      const { error: setError } = await supabase
        .from("customer_addresses")
        .update({ is_default: true })
        .eq("id", addressId)
        .eq("customer_id", user.id);

      if (setError) throw setError;

      await refreshAddresses();
      setAddressMessage("Default address updated successfully.");
    } catch (error) {
      setAddressError(error.message || "Unable to update default address.");
      try {
        await refreshAddresses();
      } catch (refreshError) {
        console.error(refreshError);
      }
    }
  }

  async function handleDeleteAddress(address) {
    if (
      !window.confirm(
        "Are you sure you want to delete this address? This action cannot be undone."
      )
    ) {
      return;
    }

    setDeletingAddressId(address.id);
    setAddressError("");
    setAddressMessage("");

    try {
      const user = await getCurrentUser();

      const { error } = await supabase
        .from("customer_addresses")
        .delete()
        .eq("id", address.id)
        .eq("customer_id", user.id);

      if (error) throw error;

      await refreshAddresses();
      setAddressMessage("Address deleted successfully.");
    } catch (error) {
      setAddressError(error.message || "Unable to delete this address.");
    } finally {
      setDeletingAddressId(null);
    }
  }

  // DESIGNS
  useEffect(() => {
    if (activePage !== "designs") return;

    let mounted = true;

    async function loadDesigns() {
      setIsLoadingDesigns(true);
      setDesignError("");
      setRequiresLogin(false);

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session) {
          if (mounted) {
            setRequiresLogin(true);
            setDesigns([]);
          }
          return;
        }

        const { data, error } = await supabase
          .from("designs")
          .select("id, title, description, image_url, category")
          .eq("is_active", true)
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (mounted) setDesigns(data || []);
      } catch (error) {
        console.error("Design loading error:", error);
        if (mounted) setDesignError("Unable to load designs. Please try again.");
      } finally {
        if (mounted) setIsLoadingDesigns(false);
      }
    }

    loadDesigns();

    return () => {
      mounted = false;
    };
  }, [activePage, refreshKey]);

  // APPOINTMENTS
  useEffect(() => {
    if (activePage !== "appointments") return;

    let mounted = true;

    async function loadAppointments() {
      setIsLoadingAppointments(true);
      setAppointmentError("");

      try {
        const user = await getCurrentUser();

        const { data, error } = await supabase
          .from("appointments")
          .select(
            "id, appointment_type, requested_date, requested_time, status, admin_notes, created_at"
          )
          .eq("customer_id", user.id)
          .order("requested_date", { ascending: false });

        if (error) throw error;

        if (mounted) setAppointments(data || []);
      } catch (error) {
        if (mounted) {
          setAppointmentError(error.message || "Unable to load appointments.");
        }
      } finally {
        if (mounted) setIsLoadingAppointments(false);
      }
    }

    loadAppointments();

    return () => {
      mounted = false;
    };
  }, [activePage, refreshKey]);

  async function handleBookAppointment(event) {
    event.preventDefault();
    setAppointmentError("");
    setAppointmentMessage("");

    if (!appointmentForm.requested_date || !appointmentForm.requested_time) {
      setAppointmentError("Please select an appointment date and time.");
      return;
    }

    const requested = new Date(
      `${appointmentForm.requested_date}T${appointmentForm.requested_time}:00+05:30`
    );

    if (
      Number.isNaN(requested.getTime()) ||
      requested.getTime() <= Date.now()
    ) {
      setAppointmentError("Please select a future appointment time.");
      return;
    }

    setIsSavingAppointment(true);

    try {
      const user = await getCurrentUser();

      const { error } = await supabase.from("appointments").insert({
        customer_id: user.id,
        appointment_type: "Shop Visit",
        requested_date: appointmentForm.requested_date,
        requested_time: appointmentForm.requested_time,
      });

      if (error) throw error;

      setAppointmentForm({
        requested_date: "",
        requested_time: "",
      });

      setAppointmentMessage(
        "Shop visit request submitted. Please wait for confirmation."
      );

      refreshCurrentPage();
    } catch (error) {
      setAppointmentError(error.message || "Unable to book appointment.");
    } finally {
      setIsSavingAppointment(false);
    }
  }

  async function handleCancelAppointment(appointment) {
    if (!canCancelAppointment(appointment)) {
      setAppointmentError(
        "Appointments within 24 hours cannot be cancelled here. Please contact BH COLLECTIONS."
      );
      return;
    }

    if (!window.confirm("Are you sure you want to cancel this appointment?")) {
      return;
    }

    setCancellingAppointmentId(appointment.id);
    setAppointmentError("");
    setAppointmentMessage("");

    try {
      const user = await getCurrentUser();

      const { error } = await supabase
        .from("appointments")
        .update({ status: "cancelled" })
        .eq("id", appointment.id)
        .eq("customer_id", user.id);

      if (error) throw error;

      setAppointmentMessage("Appointment cancelled successfully.");
      refreshCurrentPage();
    } catch (error) {
      setAppointmentError(
        error.message ||
          "Unable to cancel appointment. It may be within the 24-hour cancellation limit."
      );
    } finally {
      setCancellingAppointmentId(null);
    }
  }

  // MEASUREMENTS
  useEffect(() => {
    if (activePage !== "measurements") return;

    let mounted = true;

    async function loadMeasurements() {
      setIsLoadingMeasurements(true);
      setMeasurementError("");

      try {
        const user = await getCurrentUser();

        const { data, error } = await supabase
          .from("customer_measurements")
          .select(
            "id, customer_id, profile_name, measurement_name, measurement_value, notes, created_at, updated_at"
          )
          .eq("customer_id", user.id)
          .order("profile_name", { ascending: true })
          .order("measurement_name", { ascending: true });

        if (error) throw error;

        if (mounted) setMeasurements(data || []);
      } catch (error) {
        if (mounted) {
          setMeasurementError(error.message || "Unable to load measurements.");
        }
      } finally {
        if (mounted) setIsLoadingMeasurements(false);
      }
    }

    loadMeasurements();

    return () => {
      mounted = false;
    };
  }, [activePage, refreshKey]);

  function openNewMeasurement() {
    setEditingMeasurementId(null);
    setMeasurementForm(emptyMeasurementForm);
    setMeasurementError("");
    setMeasurementMessage("");
  }

  function openEditMeasurement(measurement) {
    setEditingMeasurementId(measurement.id);
    setMeasurementForm({
      profile_name: measurement.profile_name || "Blouse",
      measurement_name: measurement.measurement_name || "",
      measurement_value: measurement.measurement_value || "",
      notes: measurement.notes || "",
    });
    setMeasurementError("");
    setMeasurementMessage("");
  }

  async function handleSaveMeasurement(event) {
    event.preventDefault();
    setMeasurementError("");
    setMeasurementMessage("");

    const profileName = measurementForm.profile_name.trim();
    const measurementName = measurementForm.measurement_name.trim();
    const measurementValue = measurementForm.measurement_value.trim();

    if (!profileName || !measurementName || !measurementValue) {
      setMeasurementError("Please complete the profile, measurement and value.");
      return;
    }

    setIsSavingMeasurement(true);

    try {
      const user = await getCurrentUser();

      const payload = {
        profile_name: profileName,
        measurement_name: measurementName,
        measurement_value: measurementValue,
        notes: measurementForm.notes.trim() || null,
      };

      if (editingMeasurementId) {
        const { error } = await supabase
          .from("customer_measurements")
          .update(payload)
          .eq("id", editingMeasurementId)
          .eq("customer_id", user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("customer_measurements")
          .insert({
            ...payload,
            customer_id: user.id,
          });

        if (error) throw error;
      }

      setMeasurementMessage(
        editingMeasurementId
          ? "Measurement updated successfully."
          : "Measurement saved successfully."
      );

      setEditingMeasurementId(null);
      setMeasurementForm(emptyMeasurementForm);
      refreshCurrentPage();
    } catch (error) {
      setMeasurementError(error.message || "Unable to save measurement.");
    } finally {
      setIsSavingMeasurement(false);
    }
  }

  async function handleSaveCompleteProfile(event) {
    event.preventDefault();
    setMeasurementError("");
    setMeasurementMessage("");
    const profileName = completeProfileName.trim();
    if (!profileName) {
      setMeasurementError("Enter a name for this measurement profile.");
      return;
    }
    const fields = Object.entries(completeProfileValues);
    const missing = fields.filter(([, value]) => !String(value).trim());
    const invalid = fields.filter(([, value]) => !Number.isFinite(Number(value)) || Number(value) <= 0);
    if (missing.length || invalid.length) {
      setMeasurementError("Complete all eight measurements with valid positive values in inches.");
      return;
    }
    if (measurements.some((row) => (row.profile_name || "Default").toLowerCase() === profileName.toLowerCase())) {
      setMeasurementError("A profile with this name already exists. Use a different name or edit its existing measurements below.");
      return;
    }
    setIsSavingMeasurement(true);
    try {
      const user = await getCurrentUser();
      const rows = fields.map(([measurement_name, measurement_value]) => ({
        customer_id: user.id,
        profile_name: profileName,
        measurement_name,
        measurement_value: String(measurement_value).trim(),
        notes: completeProfileNotes.trim() || "Blouse measurement profile (inches).",
      }));
      const { error } = await supabase.from("customer_measurements").insert(rows);
      if (error) throw error;
      setMeasurementMessage(`Complete profile “${profileName}” saved successfully.`);
      setCompleteProfileName("");
      setCompleteProfileNotes("");
      setCompleteProfileValues({ Bust: "", Waist: "", Shoulder: "", "Blouse Length": "", Armhole: "", "Sleeve Length": "", "Front Neck Depth": "", "Back Neck Depth": "" });
      refreshCurrentPage();
    } catch (error) {
      setMeasurementError(error.message || "Unable to save the complete profile.");
    } finally {
      setIsSavingMeasurement(false);
    }
  }

  async function handleDeleteMeasurement(measurement) {
    if (!window.confirm("Delete this measurement?")) return;

    try {
      const user = await getCurrentUser();

      const { error } = await supabase
        .from("customer_measurements")
        .delete()
        .eq("id", measurement.id)
        .eq("customer_id", user.id);

      if (error) throw error;

      setMeasurementMessage("Measurement deleted.");
      refreshCurrentPage();
    } catch (error) {
      setMeasurementError(error.message || "Unable to delete measurement.");
    }
  }

  // PAYMENTS, INVOICES AND QUOTATIONS
  useEffect(() => {
    if (activePage !== "payments") return;

    let mounted = true;

    async function loadFinancialRecords() {
      setIsLoadingPayments(true);
      setPaymentError("");

      try {
        const user = await getCurrentUser();

        const { data: orderData, error: orderError } = await supabase
          .from("orders")
          .select("id, order_number, status")
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false });

        if (orderError) throw orderError;

        const orderIds = (orderData || []).map((order) => order.id);

        // FIX 1: Keep customer orders available for the payment dropdown.
        if (mounted) setMyOrders(orderData || []);

        if (!orderIds.length) {
          if (mounted) {
            setInvoices([]);
            setPayments([]);
            setQuotations([]);
          }
          return;
        }

        const [invoiceResult, paymentResult, quotationResult] =
          await Promise.all([
            supabase
              .from("invoices")
              .select(
                "id, order_id, invoice_number, total_amount, advance_amount, balance_amount, invoice_status, created_at"
              )
              .in("order_id", orderIds)
              .order("created_at", { ascending: false }),

            supabase
              .from("payments")
              .select(
                "id, order_id, amount, payment_method, transaction_id, verification_status, created_at"
              )
              .in("order_id", orderIds)
              .order("created_at", { ascending: false }),

            supabase
              .from("quotations")
              .select(
                "id, order_id, amount, description, status, approval_deadline, approved_at, created_at"
              )
              .in("order_id", orderIds)
              .order("created_at", { ascending: false }),
          ]);

        if (invoiceResult.error) throw invoiceResult.error;
        if (paymentResult.error) throw paymentResult.error;
        if (quotationResult.error) throw quotationResult.error;

        if (mounted) {
          setInvoices(invoiceResult.data || []);
          setPayments(paymentResult.data || []);
          setQuotations(quotationResult.data || []);
        }
      } catch (error) {
        if (mounted) {
          setPaymentError(error.message || "Unable to load payment records.");
        }
      } finally {
        if (mounted) setIsLoadingPayments(false);
      }
    }

    loadFinancialRecords();

    return () => {
      mounted = false;
    };
  }, [activePage, refreshKey]);

  async function handleSubmitPayment(event) {
    event.preventDefault();
    setPaymentError("");
    setPaymentMessage("");

    const amount = Number(paymentForm.amount);

    if (!paymentForm.order_id || !Number.isFinite(amount) || amount <= 0) {
      setPaymentError("Select an order and enter a valid payment amount.");
      return;
    }
    setIsSavingPayment(true);

    try {
      const user = await getCurrentUser();

      const { error } = await supabase.from("payments").insert({
        order_id: paymentForm.order_id,
        amount,
        payment_method: paymentForm.payment_method,
        transaction_id: paymentForm.transaction_id.trim() || null,
      });

      if (error) throw error;

      setPaymentForm({
        order_id: "",
        amount: "",
        payment_method: "UPI",
        transaction_id: "",
      });

      setPaymentMessage(
        "Payment details submitted. Your payment will remain pending until verified by BH COLLECTIONS."
      );

      refreshCurrentPage();
    } catch (error) {
      setPaymentError(error.message || "Unable to submit payment details.");
    } finally {
      setIsSavingPayment(false);
    }
  }

  // NOTIFICATIONS
  useEffect(() => {
    if (activePage !== "notifications") return;

    let mounted = true;

    async function loadNotifications() {
      setIsLoadingNotifications(true);
      setNotificationError("");

      try {
        const user = await getCurrentUser();

        const { data, error } = await supabase
          .from("notifications")
          .select("id, title, message, is_read, created_at")
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (mounted) setNotifications(data || []);
      } catch (error) {
        if (mounted) {
          setNotificationError(error.message || "Unable to load notifications.");
        }
      } finally {
        if (mounted) setIsLoadingNotifications(false);
      }
    }

    loadNotifications();

    return () => {
      mounted = false;
    };
  }, [activePage, refreshKey]);

  async function handleMarkNotificationRead(notification) {
    try {
      const user = await getCurrentUser();

      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notification.id)
        .eq("customer_id", user.id);

      if (error) throw error;

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notification.id ? { ...item, is_read: true } : item
        )
      );
    } catch (error) {
      setNotificationError(error.message || "Unable to update notification.");
    }
  }

  async function handleDeleteNotification(notification) {
    if (!window.confirm("Delete this notification?")) return;

    try {
      const user = await getCurrentUser();

      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", notification.id)
        .eq("customer_id", user.id);

      if (error) throw error;

      setNotifications((previous) =>
        previous.filter((item) => item.id !== notification.id)
      );
    } catch (error) {
      setNotificationError(error.message || "Unable to delete notification.");
    }
  }

  // COMPLAINTS
  useEffect(() => {
    if (activePage !== "complaints") return;

    let mounted = true;

    async function loadComplaints() {
      setIsLoadingComplaints(true);
      setComplaintError("");

      try {
        const user = await getCurrentUser();

        // FIX 2: Load this customer's orders for the related-order dropdown.
        const { data: orderData, error: orderError } = await supabase
          .from("orders")
          .select("id, order_number")
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false });

        if (orderError) throw orderError;

        if (mounted) setMyOrders(orderData || []);

        const { data, error } = await supabase
          .from("complaints")
          .select(
            "id, order_id, subject, description, status, admin_response, created_at"
          )
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (mounted) setComplaints(data || []);
      } catch (error) {
        if (mounted) {
          setComplaintError(error.message || "Unable to load complaints.");
        }
      } finally {
        if (mounted) setIsLoadingComplaints(false);
      }
    }

    loadComplaints();

    return () => {
      mounted = false;
    };
  }, [activePage, refreshKey]);

  async function handleSubmitComplaint(event) {
    event.preventDefault();
    setComplaintError("");
    setComplaintMessage("");

    const subject = complaintForm.subject.trim();
    const description = complaintForm.description.trim();
    const photos = Array.from(complaintForm.photos || []);

    if (!subject || !description) {
      setComplaintError("Please enter a subject and complaint description.");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    for (const file of photos) {
      if (!allowedTypes.includes(file.type)) {
        setComplaintError("Only JPG, PNG and WEBP photos are allowed.");
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        setComplaintError("Each complaint photo must be 5 MB or smaller.");
        return;
      }
    }

    setIsSavingComplaint(true);

    try {
      const user = await getCurrentUser();

      const { data: complaint, error } = await supabase
        .from("complaints")
        .insert({
          // FIX 3: Explicitly associate the complaint with the signed-in customer.
          customer_id: user.id,
          order_id: complaintForm.order_id || null,
          subject,
          description,
        })
        .select("id")
        .single();

      if (error) throw error;

      for (const file of photos) {
        const safeName = file.name
          .replace(/[^a-zA-Z0-9._-]/g, "_")
          .slice(-100);

        const filePath = `${user.id}/${complaint.id}/${crypto.randomUUID()}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from("complaint-attachments")
          .upload(filePath, file, {
            contentType: file.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { error: metadataError } = await supabase
          .from("complaint_attachments")
          .insert({
            complaint_id: complaint.id,
            customer_id: user.id,
            storage_path: filePath,
          });

        if (metadataError) throw metadataError;
      }

      setComplaintForm({
        order_id: "",
        subject: "",
        description: "",
        photos: [],
      });

      setComplaintMessage(
        "Your complaint has been submitted successfully."
      );

      refreshCurrentPage();
    } catch (error) {
      console.error("Complaint submission error:", error);
      setComplaintError(
        error.message ||
          "Unable to submit complaint. Please try again."
      );
    } finally {
      setIsSavingComplaint(false);
    }
  }

  async function handleReopenComplaint(complaint) {
    if (String(complaint.status).toLowerCase() !== "resolved") return;

    if (!window.confirm("Would you like to reopen this resolved complaint?")) {
      return;
    }

    try {
      const user = await getCurrentUser();

      const { error } = await supabase
        .from("complaints")
        .update({ status: "reopened" })
        .eq("id", complaint.id)
        .eq("customer_id", user.id);

      if (error) throw error;

      setComplaintMessage("Your complaint has been reopened.");
      refreshCurrentPage();
    } catch (error) {
      setComplaintError(error.message || "Unable to reopen complaint.");
    }
  }

  const filteredDesigns = designs.filter((design) => {
    const categoryMatches = selectedDesignCategory === "All Designs" || design.category === selectedDesignCategory;
    const query = designSearch.trim().toLowerCase();
    const searchable = [design.title, design.description, design.category].filter(Boolean).join(" ").toLowerCase();
    return categoryMatches && (!query || searchable.includes(query));
  });

  const measurementGroups = measurements.reduce((groups, item) => {
    const name = item.profile_name || "Default";
    if (!groups[name]) groups[name] = [];
    groups[name].push(item);
    return groups;
  }, {});

  function renderPage() {
    switch (activePage) {
      case "overview":
        return (
          <>
            <div className="customer-welcome-card">
              <div>
                <p className="customer-eyebrow">BH COLLECTIONS</p>
                <h2>Hello, {customerName}!</h2>
                <p>
                  We're happy to have you here. What would you like to create
                  today?
                </p>

                <button
                  type="button"
                  className="customer-primary-button"
                  onClick={() => navigateToPage("designs")}
                >
                  Explore Designs
                </button>

                <button
                  type="button"
                  className="customer-primary-button"
                  style={{ marginLeft: "10px" }}
                  onClick={() => navigateToPage("place-order")}
                >
                  Place New Order
                </button>
              </div>

              <div className="customer-welcome-decoration">✿</div>
            </div>

            <div className="customer-stat-grid">
              <div className="customer-stat-card">
                <span>▣</span>
                <p>Active Orders</p>
                <h3>
                  {isLoadingStats ? "..." : dashboardStats.activeOrders}
                </h3>
              </div>

              <div className="customer-stat-card">
                <span>▦</span>
                <p>Appointments</p>
                <h3>
                  {isLoadingStats ? "..." : dashboardStats.appointments}
                </h3>
              </div>

              <div className="customer-stat-card">
                <span>₹</span>
                <p>Invoice Balance</p>
                <h3>
                  {isLoadingStats
                    ? "..."
                    : dashboardStats.pendingPayments === null
                    ? "—"
                    : formatOrderPrice(dashboardStats.pendingPayments)}
                </h3>
              </div>
            </div>

            {statsError && (
              <div className="customer-content-card">
                <p>{statsError}</p>
                <button
                  type="button"
                  className="customer-primary-button"
                  onClick={refreshCurrentPage}
                >
                  Try Again
                </button>
              </div>
            )}

            <div className="customer-content-card">
              <div className="customer-section-title">
                <div>
                  <h3>Recent Orders</h3>
                  <p>Your latest tailoring orders will appear here.</p>
                </div>

                <button
                  type="button"
                  className="customer-text-button"
                  onClick={() => navigateToPage("orders")}
                >
                  View All
                </button>
              </div>

              {isLoadingRecentOrders ? (
                <div className="customer-empty-state">
                  <span>✿</span>
                  <h4>Loading recent orders...</h4>
                </div>
              ) : recentOrdersError ? (
                <div className="customer-empty-state">
                  <h4>Unable to load orders</h4>
                  <p>{recentOrdersError}</p>
                  <button
                    type="button"
                    className="customer-primary-button"
                    onClick={refreshCurrentPage}
                  >
                    Try Again
                  </button>
                </div>
              ) : recentOrders.length === 0 ? (
                <div className="customer-empty-state">
                  <span>✧</span>
                  <h4>No orders yet</h4>
                  <p>Your orders will appear here after your first order.</p>
                  <button
                    type="button"
                    className="customer-primary-button"
                    onClick={() => navigateToPage("place-order")}
                  >
                    Place Your First Order
                  </button>
                </div>
              ) : (
                <div className="customer-recent-orders">
                  {recentOrders.map((order) => (
                    <div
                      key={order.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "16px",
                        flexWrap: "wrap",
                        padding: "18px 0",
                        borderBottom: "1px solid #eee",
                      }}
                    >
                      <div>
                        <h4>
                          Order #{order.order_number ?? order.id.slice(0, 8)}
                        </h4>
                        <p>Status: {formatOrderStatus(order.status)}</p>
                        <small>
                          Requested date:{" "}
                          {formatOrderDate(order.requested_completion_date)}
                        </small>
                      </div>

                      <strong>
                        {formatOrderPrice(
                          order.final_price ?? order.estimated_price
                        )}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        );

      case "place-order":
        return (
          <PlaceOrder
            onBack={() => navigateToPage("overview")}
            onOrderCreated={() => navigateToPage("orders")}
          />
        );

      case "orders":
        return (
          <div className="customer-content-card">
            <div className="customer-section-title">
              <div>
                <h3>Your Orders</h3>
                <p>View your complete tailoring order history and progress.</p>
              </div>

              <button
                type="button"
                className="customer-text-button"
                onClick={refreshCurrentPage}
              >
                Refresh
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px", margin: "12px 0 18px" }}>
              <input aria-label="Search orders" placeholder="Search order number, service or design..." value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} style={fieldStyle} />
              <select aria-label="Filter orders by status" value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)} style={fieldStyle}>
                <option value="all">All statuses</option><option value="pending_review">Pending review</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
              </select>
              <select aria-label="Filter orders by priority" value={orderPriorityFilter} onChange={(e) => setOrderPriorityFilter(e.target.value)} style={fieldStyle}>
                <option value="all">All priorities</option><option value="normal">Normal</option><option value="urgent">Urgent</option>
              </select>
            </div>

            {isLoadingMyOrders ? (
              <div className="customer-empty-state">
                <h3>Loading your orders...</h3>
              </div>
            ) : myOrdersError ? (
              <div className="customer-empty-state">
                <h3>Unable to load your orders</h3>
                <p>{myOrdersError}</p>
                <button
                  type="button"
                  className="customer-primary-button"
                  onClick={refreshCurrentPage}
                >
                  Try Again
                </button>
              </div>
            ) : myOrders.length === 0 ? (
              <div className="customer-empty-state">
                <span>✧</span>
                <h3>No orders yet</h3>
                <p>You haven't placed any orders yet.</p>
                <button
                  type="button"
                  className="customer-primary-button"
                  onClick={() => navigateToPage("place-order")}
                >
                  Place New Order
                </button>
              </div>
            ) : (
              <>
                <p>
                  You have <strong>{myOrders.length}</strong>{" "}
                  {myOrders.length === 1 ? "order" : "orders"}.
                </p>

                {myOrders.filter((order) => {
                  const rows = orderItemsByOrder[order.id] || [];
                  const text = [order.order_number, order.status, order.priority, ...rows.flatMap((row) => [row.service_name, row.design_title])].join(" ").toLowerCase();
                  return (!orderSearch.trim() || text.includes(orderSearch.trim().toLowerCase())) &&
                    (orderStatusFilter === "all" || String(order.status || "").toLowerCase() === orderStatusFilter) &&
                    (orderPriorityFilter === "all" || String(order.priority || "").toLowerCase() === orderPriorityFilter);
                }).map((order) => {
                  const status = String(order.status || "").toLowerCase();
                  const cancelled = status === "cancelled";
                  const completed = status === "completed";
                  const expanded = expandedOrderId === order.id;
                  const deliveryAddress = formatDeliveryAddress(order);
                  const savedItems = orderItemsByOrder[order.id] || [];
                  const savedLineTotals = savedItems.map((item) => {
                    if (item.line_total !== null && item.line_total !== undefined && item.line_total !== "") return Number(item.line_total);
                    if (item.unit_price !== null && item.unit_price !== undefined && item.unit_price !== "") return Number(item.unit_price) * Math.max(1, Number(item.quantity) || 1);
                    return NaN;
                  });
                  const savedItemsTotal = savedItems.length && savedLineTotals.every(Number.isFinite)
                    ? savedLineTotals.reduce((sum, value) => sum + value, 0)
                    : null;
                  const orderTotal = order.final_price !== null && order.final_price !== undefined
                    ? order.final_price
                    : order.estimated_price !== null && order.estimated_price !== undefined
                    ? order.estimated_price
                    : savedItemsTotal !== null
                    ? savedItemsTotal + (String(order.priority || "").toLowerCase() === "urgent" ? 300 : 0)
                    : null;

                  return (
                    <article key={order.id} style={cardStyle}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: "12px",
                        }}
                      >
                        <div>
                          <h3>
                            Order #{order.order_number ?? order.id.slice(0, 8)}
                          </h3>
                          <small>
                            Placed on {formatCreatedDate(order.created_at)}
                          </small>
                        </div>

                        <span
                          style={{
                            padding: "7px 12px",
                            borderRadius: "20px",
                            background: cancelled
                              ? "#fde8e8"
                              : completed
                              ? "#e6f5eb"
                              : "#fff1e6",
                            color: cancelled
                              ? "#a12626"
                              : completed
                              ? "#236b3b"
                              : "#94521e",
                            fontSize: "13px",
                            fontWeight: 600,
                          }}
                        >
                          {formatOrderStatus(order.status)}
                        </span>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fit, minmax(180px, 1fr))",
                          gap: "16px",
                          marginTop: "18px",
                        }}
                      >
                        <div>
                          <small>Priority</small>
                          <p>{formatPriority(order.priority)}</p>
                        </div>

                        <div>
                          <small>Requested completion</small>
                          <p>
                            {formatOrderDate(order.requested_completion_date)}
                          </p>
                          <p>
                            {order.requested_completion_at
                              ? new Date(
                                  order.requested_completion_at
                                ).toLocaleTimeString("en-IN", {
                                  hour: "numeric",
                                  minute: "2-digit",
                                })
                              : "Time not available"}
                          </p>
                        </div>

                        <div>
                          <small>Confirmed completion</small>
                          <p>
                            {formatOrderDate(order.confirmed_completion_date)}
                          </p>
                        </div>

                        <div>
                          <small>Order price</small>
                          <p>
                            {formatOrderPrice(orderTotal)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="customer-primary-button"
                        onClick={() =>
                          setExpandedOrderId(expanded ? null : order.id)
                        }
                        aria-expanded={expanded}
                      >
                        {expanded ? "Hide Details" : "View Details"}
                      </button>

                      {expanded && (
                        <div
                          style={{
                            marginTop: "18px",
                            padding: "18px",
                            borderRadius: "10px",
                            background: "var(--card-bg, var(--surface-bg, #fff8f7))",
                            color: "var(--text-primary, inherit)",
                            border: "1px solid var(--border-color, #f1e2df)",
                          }}
                        >
                          <h4>Order Details & Tracking</h4>

                          <div style={{ ...cardStyle, marginTop: "12px" }}>
                            <h5>Items in this order</h5>
                            {(orderItemsByOrder[order.id] || []).length === 0 ? (
                              <p>Item-level bill details are not available for this order.</p>
                            ) : (orderItemsByOrder[order.id] || []).map((item) => (
                              <div key={item.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--border-color, #ddd)" }}>
                                <strong>{item.design_title}</strong>
                                <p>{item.service_name}{item.design_category ? ` · ${item.design_category}` : ""}</p>
                                <p>Quantity: {item.quantity || 1} · Unit price: {formatOrderPrice(item.unit_price)} · Line total: {formatOrderPrice(item.line_total)}</p>
                                {item.item_instructions && <details><summary>Item instructions and measurement snapshot</summary><p style={{ whiteSpace: "pre-wrap" }}>{item.item_instructions}</p></details>}
                              </div>
                            ))}
                            <p><strong>Total price:</strong> {formatOrderPrice(orderTotal)}</p>
                            <small>Prices shown for each item are the values saved with the order, not current gallery prices.</small>
                          </div>

                          <p>
                            <strong>Current status:</strong>{" "}
                            {formatOrderStatus(order.status)}
                          </p>

                          <p>
                            <strong>Priority:</strong>{" "}
                            {formatPriority(order.priority)}
                          </p>

                          <p>
                            <strong>Requested date:</strong>{" "}
                            {formatOrderDate(order.requested_completion_date)}
                          </p>

                          <p>
                            <strong>Requested time:</strong>{" "}
                            {order.requested_completion_at
                              ? new Date(
                                  order.requested_completion_at
                                ).toLocaleTimeString("en-IN", {
                                  hour: "numeric",
                                  minute: "2-digit",
                                })
                              : "Not available"}
                          </p>

                          <p>
                            <strong>Confirmed date:</strong>{" "}
                            {formatOrderDate(order.confirmed_completion_date)}
                          </p>

                          <p>
                            <strong>Total price:</strong>{" "}
                            {formatOrderPrice(orderTotal)}
                          </p>

                          <p>
                            <strong>Handover method:</strong>{" "}
                            {order.handover_method || "Not provided"}
                          </p>

                          <p>
                            <strong>Quotation approval:</strong>{" "}
                            {order.quotation_approved === true
                              ? "Approved"
                              : order.quotation_approved === false
                              ? "Not approved"
                              : "Not available"}
                          </p>

                          {order.handover_method ===
                            "Home pickup/drop-off" && (
                            <div style={cardStyle}>
                              <h4>Pickup / Drop-off Address</h4>
                              {deliveryAddress || "No saved address snapshot."}
                            </div>
                          )}

                          <p>
                            <strong>Your instructions:</strong>
                          </p>
                          <p style={{ whiteSpace: "pre-wrap" }}>
                            {order.customer_instructions ||
                              "No additional instructions provided."}
                          </p>

                          <small>
                            A dated status-change history is not yet available.
                          </small>
                        </div>
                      )}
                    </article>
                  );
                })}
              </>
            )}
          </div>
        );

      case "appointments":
        return (
          <div className="customer-content-card">
            <div className="customer-section-title">
              <div>
                <h3>Book a Shop Visit</h3>
                <p>
                  Appointments are for visiting the BH COLLECTIONS shop.
                  Home visits are not available.
                </p>
              </div>
            </div>

            {appointmentMessage && (
              <p role="status" style={{ color: "#236b3b" }}>
                {appointmentMessage}
              </p>
            )}

            {appointmentError && (
              <p role="alert" style={{ color: "#a12626" }}>
                {appointmentError}
              </p>
            )}

            <form
              onSubmit={handleBookAppointment}
              style={{
                ...cardStyle,
                background: "#fffaf9",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: "16px",
                }}
              >
                <label style={labelStyle}>
                  Appointment type
                  <input
                    value="Shop Visit"
                    readOnly
                    style={fieldStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Visit date
                  <input
                    type="date"
                    min={new Date().toLocaleDateString("en-CA", {
                      timeZone: "Asia/Kolkata",
                    })}
                    required
                    value={appointmentForm.requested_date}
                    onChange={(event) =>
                      setAppointmentForm((previous) => ({
                        ...previous,
                        requested_date: event.target.value,
                      }))
                    }
                    style={fieldStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Preferred time
                  <input
                    type="time"
                    required
                    value={appointmentForm.requested_time}
                    onChange={(event) =>
                      setAppointmentForm((previous) => ({
                        ...previous,
                        requested_time: event.target.value,
                      }))
                    }
                    style={fieldStyle}
                  />
                </label>
              </div>

              <button
                type="submit"
                className="customer-primary-button"
                disabled={isSavingAppointment}
                style={{ marginTop: "18px" }}
              >
                {isSavingAppointment ? "Submitting..." : "Request Shop Visit"}
              </button>
            </form>

            <div className="customer-section-title">
              <div>
                <h3>Your Appointments</h3>
                <p>View your appointment requests and their status.</p>
              </div>

              <button
                type="button"
                className="customer-text-button"
                onClick={refreshCurrentPage}
              >
                Refresh
              </button>
            </div>

            {isLoadingAppointments ? (
              <p>Loading appointments...</p>
            ) : appointmentError && appointments.length === 0 ? (
              <p>{appointmentError}</p>
            ) : appointments.length === 0 ? (
              <div className="customer-empty-state">
                <span>▦</span>
                <h3>No appointments yet</h3>
              </div>
            ) : (
              appointments.map((appointment) => {
                const cancellable = canCancelAppointment(appointment);

                return (
                  <article key={appointment.id} style={cardStyle}>
                    <h4>
                      {appointment.appointment_type || "Shop Visit"}
                    </h4>

                    <p>
                      <strong>Date:</strong>{" "}
                      {formatOrderDate(appointment.requested_date)}
                    </p>

                    <p>
                      <strong>Time:</strong>{" "}
                      {formatTime(appointment.requested_time)}
                    </p>

                    <p>
                      <strong>Status:</strong>{" "}
                      {formatOrderStatus(appointment.status)}
                    </p>

                    {appointment.admin_notes && (
                      <p>
                        <strong>Admin notes:</strong> {appointment.admin_notes}
                      </p>
                    )}

                    {["pending", "confirmed"].includes(
                      String(appointment.status || "").toLowerCase()
                    ) && (
                      cancellable ? (
                        <button
                          type="button"
                          className="customer-text-button"
                          style={{ color: "#a12626" }}
                          disabled={
                            cancellingAppointmentId === appointment.id
                          }
                          onClick={() =>
                            handleCancelAppointment(appointment)
                          }
                        >
                          {cancellingAppointmentId === appointment.id
                            ? "Cancelling..."
                            : "Cancel Appointment"}
                        </button>
                      ) : (
                        <p style={{ color: "#94521e", fontSize: "13px" }}>
                          Less than 24 hours remain. Please contact BH
                          COLLECTIONS to request cancellation.
                        </p>
                      )
                    )}
                  </article>
                );
              })
            )}
          </div>
        );

      case "measurements":
        return (
          <div className="customer-content-card">
            <div className="customer-section-title">
              <div>
                <h3>My Measurement Profiles</h3>
                <p>
                  Save separate measurements for Blouse, Chudidar or any
                  custom profile.
                </p>
              </div>
            </div>

            {measurementMessage && (
              <p role="status" style={{ color: "#236b3b" }}>
                {measurementMessage}
              </p>
            )}

            {measurementError && (
              <p role="alert" style={{ color: "#a12626" }}>
                {measurementError}
              </p>
            )}

            <form onSubmit={handleSaveCompleteProfile} style={{ ...cardStyle, background: "var(--card-bg, var(--surface-bg, #fffaf9))" }}>
              <h4>Create a Complete Blouse Measurement Profile</h4>
              <p style={{ color: "var(--text-secondary, inherit)" }}>Create separate profiles for yourself or family members. Enter all values in inches. These eight measurements are used for blouse-related services in Place New Order.</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "13px" }}>
                <label style={labelStyle}>Profile name (e.g. My Blouse, Mother, Sister)
                  <input value={completeProfileName} onChange={(e) => setCompleteProfileName(e.target.value)} placeholder="e.g. Sister - Blouse" required style={fieldStyle} />
                </label>
                {Object.keys(completeProfileValues).map((field) => (
                  <label key={field} style={labelStyle}>{field} (inches) *
                    <input type="number" min="0.1" step="0.1" value={completeProfileValues[field]} onChange={(e) => setCompleteProfileValues((old) => ({ ...old, [field]: e.target.value }))} placeholder="Enter inches" required style={fieldStyle} />
                  </label>
                ))}
                <label style={labelStyle}>Notes (optional)
                  <input value={completeProfileNotes} onChange={(e) => setCompleteProfileNotes(e.target.value)} placeholder="Fit preference or special notes" style={fieldStyle} />
                </label>
              </div>
              <button type="submit" className="customer-primary-button" disabled={isSavingMeasurement} style={{ marginTop: "15px" }}>{isSavingMeasurement ? "Saving profile..." : "Save Complete Profile"}</button>
            </form>

            <form
              onSubmit={handleSaveMeasurement}
              style={{ ...cardStyle, background: "var(--card-bg, var(--surface-bg, #fffaf9))" }}
            >
              <h4>
                {editingMeasurementId
                  ? "Edit Measurement"
                  : "Add Measurement"}
              </h4>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(190px, 1fr))",
                  gap: "15px",
                }}
              >
                <label style={labelStyle}>
                  Measurement profile
                  <input
                    list="measurement-profile-options"
                    value={measurementForm.profile_name}
                    onChange={(event) =>
                      setMeasurementForm((previous) => ({
                        ...previous,
                        profile_name: event.target.value,
                      }))
                    }
                    required
                    style={fieldStyle}
                  />
                  <datalist id="measurement-profile-options">
                    <option value="Blouse" />
                    <option value="Chudidar" />
                    <option value="Other" />
                  </datalist>
                </label>

                <label style={labelStyle}>
                  Measurement name
                  <input
                    value={measurementForm.measurement_name}
                    onChange={(event) =>
                      setMeasurementForm((previous) => ({
                        ...previous,
                        measurement_name: event.target.value,
                      }))
                    }
                    placeholder="Example: Shoulder"
                    required
                    style={fieldStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Measurement value
                  <input
                    value={measurementForm.measurement_value}
                    onChange={(event) =>
                      setMeasurementForm((previous) => ({
                        ...previous,
                        measurement_value: event.target.value,
                      }))
                    }
                    placeholder="Example: 14 inches"
                    required
                    style={fieldStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Notes (optional)
                  <input
                    value={measurementForm.notes}
                    onChange={(event) =>
                      setMeasurementForm((previous) => ({
                        ...previous,
                        notes: event.target.value,
                      }))
                    }
                    placeholder="Additional details"
                    style={fieldStyle}
                  />
                </label>
              </div>

              <div style={{ display: "flex", gap: "12px", marginTop: "18px" }}>
                <button
                  type="submit"
                  className="customer-primary-button"
                  disabled={isSavingMeasurement}
                >
                  {isSavingMeasurement ? "Saving..." : "Save Measurement"}
                </button>

                {editingMeasurementId && (
                  <button
                    type="button"
                    className="customer-text-button"
                    onClick={openNewMeasurement}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>

            {isLoadingMeasurements ? (
              <p>Loading measurements...</p>
            ) : Object.keys(measurementGroups).length === 0 ? (
              <div className="customer-empty-state">
                <span>⌁</span>
                <h3>No saved measurements</h3>
                <p>Add your first measurement above.</p>
              </div>
            ) : (
              Object.entries(measurementGroups).map(([profileName, items]) => (
                <section key={profileName} style={{ marginTop: "25px" }}>
                  <h3>{profileName}</h3>

                  {items.map((measurement) => (
                    <article key={measurement.id} style={cardStyle}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: "12px",
                        }}
                      >
                        <div>
                          <strong>{measurement.measurement_name}</strong>
                          <h3 style={{ color: "#713b4b" }}>
                            {measurement.measurement_value}
                          </h3>
                          {measurement.notes && <p>{measurement.notes}</p>}
                        </div>

                        <div>
                          <button
                            type="button"
                            className="customer-text-button"
                            onClick={() => openEditMeasurement(measurement)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="customer-text-button"
                            style={{ color: "#a12626", marginLeft: "12px" }}
                            onClick={() =>
                              handleDeleteMeasurement(measurement)
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </section>
              ))
            )}
          </div>
        );

      case "profile":
        return (
          <>
            <div className="customer-content-card">
              <div className="customer-section-title">
                <div>
                  <h3>My Personal Information</h3>
                  <p>Manage your registered account information.</p>
                </div>
                <span style={{ fontSize: "28px" }}>♙</span>
              </div>

              {isLoadingProfile ? (
                <div className="customer-empty-state">
                  <h3>Loading your profile...</h3>
                </div>
              ) : profileError && !customerProfile ? (
                <div className="customer-empty-state">
                  <p>{profileError}</p>
                  <button
                    type="button"
                    className="customer-primary-button"
                    onClick={refreshCurrentPage}
                  >
                    Try Again
                  </button>
                </div>
              ) : customerProfile ? (
                <>
                  {profileMessage && (
                    <p role="status" style={{ color: "#236b3b" }}>
                      {profileMessage}
                    </p>
                  )}

                  {profileError && (
                    <p role="alert" style={{ color: "#a12626" }}>
                      {profileError}
                    </p>
                  )}

                  <form onSubmit={handleSaveProfile}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(220px, 1fr))",
                        gap: "18px",
                        marginTop: "20px",
                      }}
                    >
                      <label style={labelStyle}>
                        Full Name
                        <input
                          value={profileForm.full_name}
                          onChange={(event) =>
                            setProfileForm((previous) => ({
                              ...previous,
                              full_name: event.target.value,
                            }))
                          }
                          required
                          style={fieldStyle}
                        />
                      </label>

                      <label style={labelStyle}>
                        Registered Phone Number
                        <input
                          value={customerProfile.phone || ""}
                          readOnly
                          style={{
                            ...fieldStyle,
                            background: "#f4f4f4",
                          }}
                        />
                        <small>Registered phone number cannot be changed here.</small>
                      </label>

                      <label style={labelStyle}>
                        Additional Phone Number
                        <input
                          value={profileForm.additional_phone}
                          onChange={(event) =>
                            setProfileForm((previous) => ({
                              ...previous,
                              additional_phone: event.target.value,
                            }))
                          }
                          placeholder="Optional additional contact number"
                          style={fieldStyle}
                        />
                      </label>

                      <label style={labelStyle}>
                        Registered Email
                        <input
                          value={customerProfile.email || ""}
                          readOnly
                          style={{
                            ...fieldStyle,
                            background: "#f4f4f4",
                          }}
                        />
                      </label>

                      <label style={labelStyle}>
                        Change Email Address
                        <input
                          type="email"
                          value={profileForm.new_email}
                          onChange={(event) =>
                            setProfileForm((previous) => ({
                              ...previous,
                              new_email: event.target.value,
                            }))
                          }
                          placeholder="Enter new email address"
                          style={fieldStyle}
                        />
                        <small>
                          Supabase will send a verification link to the new
                          email address.
                        </small>
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="customer-primary-button"
                      disabled={isSavingProfile}
                      style={{ marginTop: "20px" }}
                    >
                      {isSavingProfile ? "Saving..." : "Save Profile"}
                    </button>
                  </form>
                </>
              ) : null}
            </div>

            <div className="customer-content-card" style={{ marginTop: "24px" }}>
              <div className="customer-section-title">
                <div>
                  <h3>My Address Book</h3>
                  <p>
                    Save home, work and other addresses for order pickup and
                    drop-off.
                  </p>
                </div>
                <span style={{ fontSize: "28px" }}>⌖</span>
              </div>

              {addressMessage && (
                <div
                  role="status"
                  style={{
                    padding: "12px 15px",
                    marginTop: "18px",
                    borderRadius: "8px",
                    background: "#eaf7ed",
                    color: "#236b3b",
                  }}
                >
                  {addressMessage}
                </div>
              )}

              {addressError && (
                <div
                  role="alert"
                  style={{
                    padding: "12px 15px",
                    marginTop: "18px",
                    borderRadius: "8px",
                    background: "#fdecec",
                    color: "#a12626",
                  }}
                >
                  {addressError}
                </div>
              )}

              <button
                type="button"
                className="customer-primary-button"
                style={{ marginTop: "20px" }}
                onClick={openAddAddressForm}
              >
                + Add New Address
              </button>

              {showAddressForm && (
                <form
                  onSubmit={handleSaveAddress}
                  style={{
                    marginTop: "22px",
                    padding: "22px",
                    border: "1px solid #eadbd8",
                    borderRadius: "12px",
                    background: "#fffaf9",
                  }}
                >
                  <h3 style={{ color: "#713b4b" }}>
                    {editingAddressId ? "Edit Address" : "Add New Address"}
                  </h3>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: "16px",
                    }}
                  >
                    <label style={labelStyle}>
                      Address Type
                      <select
                        value={addressForm.address_type}
                        onChange={(event) =>
                          setAddressForm((previous) => ({
                            ...previous,
                            address_type: event.target.value,
                          }))
                        }
                        style={fieldStyle}
                      >
                        <option value="home">Home</option>
                        <option value="work">Work</option>
                        <option value="other">Other</option>
                      </select>
                    </label>

                    <label style={labelStyle}>
                      Full Address
                      <textarea
                        value={addressForm.full_address}
                        onChange={(event) =>
                          setAddressForm((previous) => ({
                            ...previous,
                            full_address: event.target.value,
                          }))
                        }
                        placeholder="House/Flat number, street, area, landmark"
                        rows={3}
                        required
                        style={{ ...fieldStyle, resize: "vertical" }}
                      />
                    </label>

                    <label style={labelStyle}>
                      City / Town / Village
                      <input
                        value={addressForm.city}
                        onChange={(event) =>
                          setAddressForm((previous) => ({
                            ...previous,
                            city: event.target.value,
                          }))
                        }
                        required
                        style={fieldStyle}
                      />
                    </label>

                    <label style={labelStyle}>
                      State
                      <input
                        value={addressForm.state}
                        onChange={(event) =>
                          setAddressForm((previous) => ({
                            ...previous,
                            state: event.target.value,
                          }))
                        }
                        required
                        style={fieldStyle}
                      />
                    </label>

                    <label style={labelStyle}>
                      PIN Code
                      <input
                        inputMode="numeric"
                        maxLength={6}
                        value={addressForm.postal_code}
                        onChange={(event) =>
                          setAddressForm((previous) => ({
                            ...previous,
                            postal_code: event.target.value
                              .replace(/\D/g, "")
                              .slice(0, 6),
                          }))
                        }
                        required
                        style={fieldStyle}
                      />
                    </label>
                  </div>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "9px",
                      marginTop: "18px",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={addressForm.is_default}
                      onChange={(event) =>
                        setAddressForm((previous) => ({
                          ...previous,
                          is_default: event.target.checked,
                        }))
                      }
                    />
                    Set as my default address
                  </label>

                  <div style={{ display: "flex", gap: "12px", marginTop: "20px" }}>
                    <button
                      type="submit"
                      className="customer-primary-button"
                      disabled={isSavingAddress}
                    >
                      {isSavingAddress ? "Saving..." : "Save Address"}
                    </button>

                    <button
                      type="button"
                      className="customer-text-button"
                      onClick={() => {
                        setShowAddressForm(false);
                        setEditingAddressId(null);
                        setAddressForm(emptyAddressForm);
                        setAddressError("");
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div style={{ marginTop: "24px" }}>
                {isLoadingAddresses ? (
                  <p>Loading saved addresses...</p>
                ) : addresses.length === 0 ? (
                  <div className="customer-empty-state">
                    <span>⌖</span>
                    <h3>No saved addresses yet</h3>
                    <p>Add your first address for future orders.</p>
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(250px, 1fr))",
                      gap: "16px",
                    }}
                  >
                    {addresses.map((address) => (
                      <article
                        key={address.id}
                        style={{
                          ...cardStyle,
                          border: address.is_default
                            ? "2px solid #a45c70"
                            : "1px solid #eadbd8",
                          background: address.is_default ? "#fff8f7" : "#fff",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: "10px",
                          }}
                        >
                          <h4 style={{ textTransform: "capitalize" }}>
                            {address.address_type || "Other"} Address
                          </h4>

                          {address.is_default && (
                            <strong style={{ color: "#713b4b" }}>
                              DEFAULT
                            </strong>
                          )}
                        </div>

                        <p style={{ whiteSpace: "pre-wrap" }}>
                          {address.full_address}
                        </p>

                        <p>
                          {address.city}, {address.state}
                        </p>

                        <p>PIN: {address.postal_code}</p>

                        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="customer-text-button"
                            onClick={() => openEditAddressForm(address)}
                          >
                            Edit
                          </button>

                          {!address.is_default && (
                            <button
                              type="button"
                              className="customer-text-button"
                              onClick={() =>
                                handleSetDefaultAddress(address.id)
                              }
                            >
                              Set Default
                            </button>
                          )}

                          <button
                            type="button"
                            className="customer-text-button"
                            style={{ color: "#a12626" }}
                            disabled={deletingAddressId === address.id}
                            onClick={() => handleDeleteAddress(address)}
                          >
                            {deletingAddressId === address.id
                              ? "Deleting..."
                              : "Delete"}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        );

      case "payments":
        return (
          <div className="customer-content-card">
            <div className="customer-section-title">
              <div>
                <h3>Payments & Invoices</h3>
                <p>View your invoices, quotations and submitted payments.</p>
              </div>

              <button
                type="button"
                className="customer-text-button"
                onClick={refreshCurrentPage}
              >
                Refresh
              </button>
            </div>

            {paymentError && (
              <p role="alert" style={{ color: "#a12626" }}>
                {paymentError}
              </p>
            )}

            {paymentMessage && (
              <p role="status" style={{ color: "#236b3b" }}>
                {paymentMessage}
              </p>
            )}

            {isLoadingPayments ? (
              <p>Loading financial records...</p>
            ) : (
              <>
                <h3>Invoices</h3>

                {invoices.length === 0 ? (
                  <p>No invoices are available yet.</p>
                ) : (
                  invoices.map((invoice) => (
                    <article key={invoice.id} style={cardStyle}>
                      <h4>Invoice: {invoice.invoice_number || "Pending number"}</h4>
                      <p>
                        <strong>Total:</strong>{" "}
                        {formatOrderPrice(invoice.total_amount)}
                      </p>
                      <p>
                        <strong>Advance:</strong>{" "}
                        {formatOrderPrice(invoice.advance_amount)}
                      </p>
                      <p>
                        <strong>Balance:</strong>{" "}
                        {formatOrderPrice(invoice.balance_amount)}
                      </p>
                      <p>
                        <strong>Status:</strong>{" "}
                        {formatOrderStatus(invoice.invoice_status)}
                      </p>
                      <small>{formatCreatedDate(invoice.created_at)}</small>
                    </article>
                  ))
                )}

                <h3 style={{ marginTop: "28px" }}>Quotations</h3>

                {quotations.length === 0 ? (
                  <p>No quotations are available yet.</p>
                ) : (
                  quotations.map((quotation) => (
                    <article key={quotation.id} style={cardStyle}>
                      <h4>Quotation</h4>
                      <p>
                        <strong>Amount:</strong>{" "}
                        {formatOrderPrice(quotation.amount)}
                      </p>
                      <p>
                        <strong>Description:</strong>{" "}
                        {quotation.description || "No description"}
                      </p>
                      <p>
                        <strong>Status:</strong>{" "}
                        {formatOrderStatus(quotation.status)}
                      </p>
                      {quotation.approval_deadline && (
                        <p>
                          <strong>Approval deadline:</strong>{" "}
                          {formatCreatedDate(quotation.approval_deadline)}
                        </p>
                      )}
                    </article>
                  ))
                )}

                <h3 style={{ marginTop: "28px" }}>Submit Payment Details</h3>

                <p>
                  Submit your payment reference after making a payment. The
                  payment will be pending until verified by BH COLLECTIONS.
                </p>

                <form
                  onSubmit={handleSubmitPayment}
                  style={{ ...cardStyle, background: "var(--card-bg, var(--surface-bg, #fffaf9))" }}
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(200px, 1fr))",
                      gap: "15px",
                    }}
                  >
                    <label style={labelStyle}>
                      Order
                      <select
                        value={paymentForm.order_id}
                        onChange={(event) =>
                          setPaymentForm((previous) => ({
                            ...previous,
                            order_id: event.target.value,
                          }))
                        }
                        required
                        style={fieldStyle}
                      >
                        <option value="">Select an order</option>
                        {myOrders.map((order) => (
                          <option key={order.id} value={order.id}>
                            Order #{order.order_number ?? order.id.slice(0, 8)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label style={labelStyle}>
                      Amount paid (₹)
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={paymentForm.amount}
                        onChange={(event) =>
                          setPaymentForm((previous) => ({
                            ...previous,
                            amount: event.target.value,
                          }))
                        }
                        required
                        style={fieldStyle}
                      />
                    </label>

                    <label style={labelStyle}>
                      Payment method
                      <select
                        value={paymentForm.payment_method}
                        onChange={(event) =>
                          setPaymentForm((previous) => ({
                            ...previous,
                            payment_method: event.target.value,
                          }))
                        }
                        style={fieldStyle}
                      >
                        <option value="UPI">UPI</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash">Cash</option>
                        <option value="Other">Other</option>
                      </select>
                    </label>

                    <label style={labelStyle}>
                      Transaction / Reference ID
                      <input
                        value={paymentForm.transaction_id}
                        onChange={(event) =>
                          setPaymentForm((previous) => ({
                            ...previous,
                            transaction_id: event.target.value,
                          }))
                        }
                        placeholder="Enter transaction reference"
                        style={fieldStyle}
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="customer-primary-button"
                    disabled={isSavingPayment}
                    style={{ marginTop: "18px" }}
                  >
                    {isSavingPayment ? "Submitting..." : "Submit Payment Details"}
                  </button>
                </form>

                <h3 style={{ marginTop: "28px" }}>Payment History</h3>

                {payments.length === 0 ? (
                  <p>No payment records yet.</p>
                ) : (
                  payments.map((payment) => (
                    <article key={payment.id} style={cardStyle}>
                      <p>
                        <strong>Amount:</strong>{" "}
                        {formatOrderPrice(payment.amount)}
                      </p>
                      <p>
                        <strong>Method:</strong>{" "}
                        {payment.payment_method || "Not specified"}
                      </p>
                      <p>
                        <strong>Reference:</strong>{" "}
                        {payment.transaction_id || "Not provided"}
                      </p>
                      <p>
                        <strong>Verification:</strong>{" "}
                        {formatOrderStatus(payment.verification_status)}
                      </p>
                      <small>{formatCreatedDate(payment.created_at)}</small>
                    </article>
                  ))
                )}

                <p
                  style={{
                    marginTop: "20px",
                    padding: "14px",
                    borderRadius: "8px",
                    background: "#fff8e8",
                    color: "#795b20",
                    fontSize: "13px",
                  }}
                >
                  Online payment gateway and receipt-image upload are not
                  activated in this page. They require the payment provider
                  configuration and the verified receipt-storage setup.
                </p>
              </>
            )}
          </div>
        );

      case "notifications":
        return (
          <div className="customer-content-card">
            <div className="customer-section-title">
              <div>
                <h3>Your Notifications</h3>
                <p>Order, quotation, payment, appointment and complaint updates.</p>
              </div>

              <button
                type="button"
                className="customer-text-button"
                onClick={refreshCurrentPage}
              >
                Refresh
              </button>
            </div>

            {notificationError && (
              <p role="alert" style={{ color: "#a12626" }}>
                {notificationError}
              </p>
            )}

            {isLoadingNotifications ? (
              <p>Loading notifications...</p>
            ) : notifications.length === 0 ? (
              <div className="customer-empty-state">
                <span>♧</span>
                <h3>No notifications</h3>
                <p>Your updates will appear here.</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <article
                  key={notification.id}
                  style={{
                    ...cardStyle,
                    background: notification.is_read ? "#fff" : "#fff8f7",
                    border: notification.is_read
                      ? "1px solid #eadbd8"
                      : "1px solid #d9b3bf",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <h4>{notification.title || "BH COLLECTIONS Update"}</h4>
                      <p style={{ whiteSpace: "pre-wrap" }}>
                        {notification.message}
                      </p>
                      <small>{formatCreatedDate(notification.created_at)}</small>
                    </div>

                    {!notification.is_read && (
                      <span style={{ color: "#a45c70", fontWeight: 700 }}>
                        NEW
                      </span>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: "15px", marginTop: "14px" }}>
                    {!notification.is_read && (
                      <button
                        type="button"
                        className="customer-text-button"
                        onClick={() =>
                          handleMarkNotificationRead(notification)
                        }
                      >
                        Mark as Read
                      </button>
                    )}

                    <button
                      type="button"
                      className="customer-text-button"
                      style={{ color: "#a12626" }}
                      onClick={() =>
                        handleDeleteNotification(notification)
                      }
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        );

      case "complaints":
        return (
          <div className="customer-content-card">
            <div className="customer-section-title">
              <div>
                <h3>Help & Support</h3>
                <p>
                  Report order, quality or delivery issues. You can attach
                  photos to help explain the problem.
                </p>
              </div>
            </div>

            {complaintMessage && (
              <p role="status" style={{ color: "#236b3b" }}>
                {complaintMessage}
              </p>
            )}

            {complaintError && (
              <p role="alert" style={{ color: "#a12626" }}>
                {complaintError}
              </p>
            )}

            <form
              onSubmit={handleSubmitComplaint}
              style={{ ...cardStyle, background: "var(--card-bg, var(--surface-bg, #fffaf9))" }}
            >
              <h3>Submit a Complaint</h3>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: "15px",
                }}
              >
                <label style={labelStyle}>
                  Related order (optional)
                  <select
                    value={complaintForm.order_id}
                    onChange={(event) =>
                      setComplaintForm((previous) => ({
                        ...previous,
                        order_id: event.target.value,
                      }))
                    }
                    style={fieldStyle}
                  >
                    <option value="">Not related to a specific order</option>
                    {myOrders.map((order) => (
                      <option key={order.id} value={order.id}>
                        Order #{order.order_number ?? order.id.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={labelStyle}>
                  Complaint category
                  <select
                    value={complaintForm.subject}
                    onChange={(event) =>
                      setComplaintForm((previous) => ({
                        ...previous,
                        subject: event.target.value,
                      }))
                    }
                    required
                    style={fieldStyle}
                  >
                    <option value="">Select category</option>
                    <option value="Order Issue">Order Issue</option>
                    <option value="Quality Issue">Quality Issue</option>
                    <option value="Delivery Issue">Delivery Issue</option>
                    <option value="Payment Issue">Payment Issue</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
              </div>

              <label style={{ ...labelStyle, marginTop: "15px" }}>
                Describe your complaint
                <textarea
                  rows={5}
                  value={complaintForm.description}
                  onChange={(event) =>
                    setComplaintForm((previous) => ({
                      ...previous,
                      description: event.target.value,
                    }))
                  }
                  required
                  placeholder="Explain the issue..."
                  style={{ ...fieldStyle, resize: "vertical" }}
                />
              </label>

              <label style={{ ...labelStyle, marginTop: "15px" }}>
                Attach photos (optional, JPG/PNG/WEBP, max 5 MB each)
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(event) =>
                    setComplaintForm((previous) => ({
                      ...previous,
                      photos: Array.from(event.target.files || []),
                    }))
                  }
                  style={fieldStyle}
                />
              </label>

              {complaintForm.photos.length > 0 && (
                <p>
                  {complaintForm.photos.length} photo(s) selected.
                </p>
              )}

              <button
                type="submit"
                className="customer-primary-button"
                disabled={isSavingComplaint}
                style={{ marginTop: "18px" }}
              >
                {isSavingComplaint ? "Submitting..." : "Submit Complaint"}
              </button>
            </form>

            <div className="customer-section-title">
              <div>
                <h3>Your Complaints</h3>
                <p>Track support requests and admin replies.</p>
              </div>

              <button
                type="button"
                className="customer-text-button"
                onClick={refreshCurrentPage}
              >
                Refresh
              </button>
            </div>

            {isLoadingComplaints ? (
              <p>Loading complaints...</p>
            ) : complaints.length === 0 ? (
              <div className="customer-empty-state">
                <span>?</span>
                <h3>No complaints submitted</h3>
              </div>
            ) : (
              complaints.map((complaint) => (
                <article key={complaint.id} style={cardStyle}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <h4>{complaint.subject}</h4>
                    <strong>{formatOrderStatus(complaint.status)}</strong>
                  </div>

                  <small>
                    Submitted on {formatCreatedDate(complaint.created_at)}
                  </small>

                  <p style={{ whiteSpace: "pre-wrap" }}>
                    {complaint.description}
                  </p>

                  {complaint.admin_response && (
                    <div
                      style={{
                        padding: "14px",
                        borderRadius: "8px",
                        background: "#fff8f7",
                        marginTop: "12px",
                      }}
                    >
                      <strong>BH COLLECTIONS response</strong>
                      <p style={{ whiteSpace: "pre-wrap" }}>
                        {complaint.admin_response}
                      </p>
                    </div>
                  )}

                  {String(complaint.status).toLowerCase() === "resolved" && (
                    <button
                      type="button"
                      className="customer-primary-button"
                      style={{ marginTop: "14px" }}
                      onClick={() => handleReopenComplaint(complaint)}
                    >
                      Reopen Complaint
                    </button>
                  )}

                  {String(complaint.status).toLowerCase() === "closed" && (
                    <p style={{ color: "#777", fontSize: "13px" }}>
                      This complaint is closed and cannot be reopened from
                      this page.
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
        );

      case "designs":
        return (
          <div className="customer-design-gallery">
            {isLoadingDesigns ? (
              <div className="customer-empty-state">
                <h3>Loading designs...</h3>
              </div>
            ) : requiresLogin ? (
              <div className="customer-empty-state">
                <span>♙</span>
                <h3>Sign in to view designs</h3>
                <p>Please sign in to explore the design gallery.</p>
              </div>
            ) : designError ? (
              <div className="customer-empty-state">
                <h3>Unable to load designs</h3>
                <p>{designError}</p>
                <button
                  type="button"
                  className="customer-primary-button"
                  onClick={refreshCurrentPage}
                >
                  Try Again
                </button>
              </div>
            ) : (
              <>
                <div className="customer-design-heading">
                  <h3>Explore Our Collection</h3>
                  <p>
                    Find beautiful designs and inspiration for your next outfit.
                  </p>
                </div>

                <div style={{ margin: "16px 0", maxWidth: "560px" }}>
                  <label htmlFor="customer-design-search" style={{ ...labelStyle, marginBottom: "7px" }}>Search designs</label>
                  <input
                    id="customer-design-search"
                    type="search"
                    placeholder="Search by design name, description or category..."
                    value={designSearch}
                    onChange={(event) => setDesignSearch(event.target.value)}
                    style={fieldStyle}
                  />
                  {designSearch && (
                    <button type="button" className="customer-text-button" onClick={() => setDesignSearch("")}>Clear search</button>
                  )}
                </div>

                <div
                  className="customer-design-categories"
                  aria-label="Filter designs by category"
                >
                  {designCategories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      className={
                        selectedDesignCategory === category ? "active" : ""
                      }
                      aria-pressed={selectedDesignCategory === category}
                      onClick={() => setSelectedDesignCategory(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>

                <p>
                  Showing <strong>{filteredDesigns.length}</strong>{" "}
                  {filteredDesigns.length === 1 ? "design" : "designs"}
                </p>

                {filteredDesigns.length > 0 ? (
                  <div className="customer-design-grid">
                    {filteredDesigns.map((design) => {
                      const imageUrl = getDesignImageUrl(design.image_url);

                      return (
                        <article
                          className="customer-design-card"
                          key={design.id}
                          onClick={() => setSelectedDesign(design)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (
                              event.key === "Enter" ||
                              event.key === " "
                            ) {
                              event.preventDefault();
                              setSelectedDesign(design);
                            }
                          }}
                          style={{ cursor: "pointer" }}
                        >
                          <div className="customer-design-image">
                            {imageUrl ? (
                              <img
                                className="customer-design-photo"
                                src={imageUrl}
                                alt={design.title}
                                loading="lazy"
                              />
                            ) : (
                              <>
                                <span>✿</span>
                                <small>BH COLLECTIONS</small>
                              </>
                            )}
                          </div>

                          <div className="customer-design-details">
                            <span>{design.category || "Design"}</span>
                            <h4>{design.title}</h4>
                            <p>
                              {design.description ||
                                "Explore this beautiful design."}
                            </p>
                            <small>Click to view details</small>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="customer-empty-state">
                    <span>✧</span>
                    <h3>No designs available</h3>
                    <p>There are no active designs in this category.</p>
                  </div>
                )}
              </>
            )}

            {selectedDesign && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Design details"
                onClick={() => setSelectedDesign(null)}
                style={{
                  position: "fixed",
                  inset: 0,
                  zIndex: 1000,
                  background: "rgba(0,0,0,0.65)",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  padding: "20px",
                  overflowY: "auto",
                }}
              >
                <div
                  onClick={(event) => event.stopPropagation()}
                  style={{
                    width: "100%",
                    maxWidth: "650px",
                    maxHeight: "90vh",
                    overflowY: "auto",
                    padding: "22px",
                    background: "var(--card-bg, var(--surface-bg, #fff))",
                    color: "var(--text-primary, #333)",
                    border: "1px solid var(--border-color, transparent)",
                    borderRadius: "14px",
                  }}
                >
                  {getDesignImageUrl(selectedDesign.image_url) && (
                    <img
                      src={getDesignImageUrl(selectedDesign.image_url)}
                      alt={selectedDesign.title}
                      style={{
                        width: "100%",
                        maxHeight: "500px",
                        objectFit: "contain",
                        borderRadius: "10px",
                      }}
                    />
                  )}

                  <h2>{selectedDesign.title}</h2>
                  <p style={{ color: "#a45c70" }}>
                    {selectedDesign.category || "Design"}
                  </p>
                  <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>
                    {selectedDesign.description ||
                      "No additional description available."}
                  </p>

                  <button
                    type="button"
                    className="customer-primary-button"
                    onClick={() => setSelectedDesign(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  }

  return (
    <div
      className={`customer-dashboard theme-${theme} ${
        isSidebarCollapsed ? "sidebar-collapsed" : ""
      } ${isMobileMenuOpen ? "mobile-menu-open" : ""}`}
    >
      {isMobileMenuOpen && (
        <button
          type="button"
          className="customer-mobile-menu-backdrop"
          aria-label="Close customer menu"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
      <aside className="customer-sidebar">
        <a href="#customer-home" className="customer-brand">
          <div className="brand-logo">BH</div>
          <div>
            <h2>BH COLLECTIONS</h2>
            <span>CUSTOMER PORTAL</span>
          </div>
        </a>

        <button
          type="button"
          className="customer-sidebar-toggle"
          onClick={() =>
            setIsSidebarCollapsed((previous) => !previous)
          }
          aria-label={
            isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
          }
          title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isSidebarCollapsed ? "›" : "‹"}
          <span>{isSidebarCollapsed ? "Expand" : "Collapse"}</span>
        </button>

        <div className="customer-menu-heading">CUSTOMER MENU</div>

        <nav id="customer-navigation" className="customer-navigation" aria-label="Customer navigation">
          {menuItems.map((item) => (
            <button
              key={item.id}
              type="button"
              title={isSidebarCollapsed ? item.label : ""}
              aria-current={activePage === item.id ? "page" : undefined}
              className={
                activePage === item.id
                  ? "customer-menu-item active"
                  : "customer-menu-item"
              }
              onClick={() => navigateToPage(item.id)}
            >
              <span className="customer-menu-icon">{item.icon}</span>
              <span className="customer-menu-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="customer-logout-button"
          onClick={onLogout}
          title="Sign Out"
        >
          ↪ <span>Sign Out</span>
        </button>
      </aside>

      <main className="customer-main" id="customer-home">
        <header className="customer-topbar">
          <button
            type="button"
            className="customer-mobile-menu-button"
            aria-label={isMobileMenuOpen ? "Close customer menu" : "Open customer menu"}
            aria-expanded={isMobileMenuOpen}
            aria-controls="customer-navigation"
            onClick={() => setIsMobileMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">{isMobileMenuOpen ? "×" : "☰"}</span>
          </button>
          <div>
            <p>BH COLLECTIONS / CUSTOMER PORTAL</p>
            <h2>{currentPage.title}</h2>
          </div>

          <div className="customer-topbar-actions">
            <button
              type="button"
              className="customer-theme-toggle"
              onClick={() =>
                setTheme((current) => (current === "light" ? "dark" : "light"))
              }
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            >
              <span aria-hidden="true">{theme === "light" ? "🌙" : "☀️"}</span>
              <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
            </button>

            <div className="customer-account">
              <div className="customer-avatar">
              {customerName.charAt(0).toUpperCase()}
            </div>
              <span>{customerName}</span>
            </div>
          </div>
        </header>

        <section className="customer-page-content">
          <p className="customer-page-description">
            {currentPage.description}
          </p>

          {renderPage()}
        </section>

        <footer className="customer-footer">
          © {new Date().getFullYear()} BH COLLECTIONS. All rights reserved.
        </footer>
      </main>
    </div>
  );
}

export default CustomerDashboard;