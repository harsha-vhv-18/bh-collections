import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import "./AdminDashboard.css";

const DEFAULT_URGENT_CHARGE = 300;

const MENU = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "orders", label: "Orders", icon: "▣" },
  { id: "appointments", label: "Appointments", icon: "▦" },
  { id: "services", label: "Services", icon: "✂" },
  { id: "designs", label: "Design Gallery", icon: "▧" },
  { id: "customers", label: "Customers", icon: "♙" },
  { id: "payments", label: "Payments", icon: "₹" },
  { id: "quotations", label: "Quotations", icon: "▤" },
  { id: "invoices", label: "Invoices", icon: "▥" },
  { id: "complaints", label: "Complaints", icon: "!" },
  { id: "delivery_disputes", label: "Delivery Disputes", icon: "↗" },
  { id: "contact_enquiries", label: "Contact Enquiries", icon: "✉" },
  { id: "notifications", label: "Notifications", icon: "♢" },
  { id: "settings", label: "Website Settings", icon: "⚙" },
  { id: "activity", label: "Activity Logs", icon: "◷" },
];

const TABLES = [
  "orders",
  "appointments",
  "services",
  "designs",
  "profiles",
  "payments",
  "quotations",
  "invoices",
  "complaints",
  "delivery_disputes",
  "contact_enquiries",
  "notifications",
  "admin_activity_logs",
];

const STATUS_OPTIONS = {
  orderStatus: [
    "pending_review",
    "quoted",
    "confirmed",
    "in_progress",
    "ready",
    "completed",
    "cancelled",
  ],
  appointmentStatus: ["pending", "confirmed", "completed", "cancelled"],
  paymentStatus: ["pending", "verified", "rejected"],
  quotationStatus: ["pending", "approved", "rejected", "expired"],
  invoiceStatus: ["pending", "partially_paid", "paid", "cancelled"],
  complaintStatus: ["open", "in_progress", "resolved", "closed"],
  disputeStatus: ["open", "under_review", "resolved", "rejected"],
};

const FIELDS = {
  services: [
    { name: "name", label: "Service name", required: true },
    { name: "description", label: "Description", type: "textarea" },
    { name: "display_order", label: "Display order", type: "number" },
    { name: "is_active", label: "Active", type: "checkbox" },
  ],
  orders: [
    {
      name: "status",
      label: "Order status",
      type: "select",
      options: STATUS_OPTIONS.orderStatus,
    },
    {
      name: "priority",
      label: "Priority",
      type: "select",
      options: ["normal", "urgent"],
    },
    { name: "estimated_price", label: "Estimated price", type: "number" },
    { name: "final_price", label: "Final price", type: "number" },
    {
      name: "confirmed_completion_date",
      label: "Confirmed completion date",
      type: "date",
    },
  ],
  appointments: [
    {
      name: "status",
      label: "Appointment status",
      type: "select",
      options: STATUS_OPTIONS.appointmentStatus,
    },
    { name: "requested_date", label: "Requested date", type: "date" },
    { name: "requested_time", label: "Requested time", type: "time" },
    { name: "admin_notes", label: "Admin notes", type: "textarea" },
  ],
  payments: [
    {
      name: "verification_status",
      label: "Verification status",
      type: "select",
      options: STATUS_OPTIONS.paymentStatus,
    },
  ],
  quotations: [
    {
      name: "amount",
      label: "Quotation amount",
      type: "number",
      required: true,
    },
    { name: "description", label: "Description", type: "textarea" },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: STATUS_OPTIONS.quotationStatus,
    },
    {
      name: "approval_deadline",
      label: "Approval deadline",
      type: "datetime-local",
    },
  ],
  invoices: [
    { name: "invoice_number", label: "Invoice number", required: true },
    {
      name: "total_amount",
      label: "Total amount",
      type: "number",
      required: true,
    },
    { name: "advance_amount", label: "Advance received", type: "number" },
    {
      name: "invoice_status",
      label: "Invoice status",
      type: "select",
      options: STATUS_OPTIONS.invoiceStatus,
    },
  ],
  complaints: [
    {
      name: "status",
      label: "Status",
      type: "select",
      options: STATUS_OPTIONS.complaintStatus,
    },
    { name: "admin_response", label: "Response to customer", type: "textarea" },
  ],
  delivery_disputes: [
    {
      name: "status",
      label: "Status",
      type: "select",
      options: STATUS_OPTIONS.disputeStatus,
    },
    { name: "resolution_notes", label: "Resolution notes", type: "textarea" },
  ],
};

const CREATE_FIELDS = {
  services: FIELDS.services,
  quotations: [
    { name: "order_id", label: "Order ID", required: true },
    ...FIELDS.quotations,
  ],
  invoices: [
    { name: "order_id", label: "Order ID", required: true },
    ...FIELDS.invoices,
  ],
};

const TITLES = {
  orders: "Orders",
  appointments: "Appointments",
  services: "Services",
  designs: "Design Gallery",
  customers: "Customers",
  payments: "Payments",
  quotations: "Quotations",
  invoices: "Invoices",
  complaints: "Complaints",
  delivery_disputes: "Delivery Disputes",
  contact_enquiries: "Contact Enquiries",
  notifications: "Notifications",
  activity: "Activity Logs",
};

const DEFAULT_HOMEPAGE = {
  hero_title_first: "Beautiful designs",
  hero_title_second: "made with care",
  hero_title_highlight: "for every occasion",
  hero_description:
    "Discover beautiful blouse stitching, designer blouses and embroidery.",
  hero_button_text: "Explore designs",
  welcome_title: "Welcome to BH COLLECTIONS",
  welcome_description:
    "Thoughtful tailoring and beautiful embroidery, made with care.",
  services_title: "Our Services",
  services_description: "Explore our tailoring and embroidery services.",
  designs_title: "Featured Designs",
  designs_description:
    "Discover designs created with care and attention to detail.",
  featured_design_ids: [],
  about_title: "About BH COLLECTIONS",
  about_description:
    "We bring your ideas to life through tailoring and embroidery.",
  contact_title: "Get in Touch",
  contact_description:
    "Contact us to discuss your design and tailoring requirements.",
  hero_background_image: "",
  services_background_image: "",
  designs_background_image: "",
  about_background_image: "",
  contact_background_image: "",
};

const HOMEPAGE_IMAGE_FIELDS = [
  { name: "hero_background_image", label: "Hero background image" },
  {
    name: "services_background_image",
    label: "Services section background",
  },
  { name: "designs_background_image", label: "Designs section background" },
  { name: "about_background_image", label: "About section background" },
  { name: "contact_background_image", label: "Contact section background" },
];

const DEFAULT_BRANDING = {
  logo_url: "",
  customer_background_url: "",
  admin_background_url: "",
};

const BRANDING_IMAGE_FIELDS = [
  {
    name: "logo_url",
    label: "Website logo",
    description: "The logo to use across the BH COLLECTIONS website.",
    type: "logo",
  },
  {
    name: "customer_background_url",
    label: "Customer Dashboard background",
    description: "Background image displayed in the customer dashboard.",
    type: "background",
  },
  {
    name: "admin_background_url",
    label: "Admin Dashboard background",
    description: "Background image displayed in the admin dashboard.",
    type: "background",
  },
];

function displayValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function formatLabel(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function getPublicImageUrl(imagePath) {
  if (!imagePath || typeof imagePath !== "string") return "";

  const value = imagePath.trim();
  if (!value) return "";

  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:") ||
    value.startsWith("blob:")
  ) {
    return value;
  }

  let cleanPath = value.replace(/^\/+/, "");
  cleanPath = cleanPath.replace(/^design-images\//, "");

  const { data } = supabase.storage
    .from("design-images")
    .getPublicUrl(cleanPath);

  return data?.publicUrl || "";
}

function getDesignImages(design) {
  if (!design) return [];

  const imageList = [
    ...(Array.isArray(design.image_urls) ? design.image_urls : []),
    design.image_url,
  ];

  return [...new Set(imageList.filter(Boolean))]
    .map(getPublicImageUrl)
    .filter(Boolean);
}

function AdminDashboard({ adminName = "Administrator", onLogout }) {
  const [activePage, setActivePage] = useState("overview");
  const [data, setData] = useState({});

  const [settings, setSettings] = useState({
    require_login_for_gallery: true,
    allow_customer_design_uploads: false,
    enable_quality_issue_option: false,
    whatsapp_messages_per_order_default: 5,
    urgent_charges_by_service: {},
  });

  const [homepage, setHomepage] = useState(DEFAULT_HOMEPAGE);
  const [branding, setBranding] = useState(DEFAULT_BRANDING);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);

  const [previewImage, setPreviewImage] = useState(null);
  const [serviceImageFile, setServiceImageFile] = useState(null);
  const [removeServiceImage, setRemoveServiceImage] = useState(false);

  const [homepageImageFiles, setHomepageImageFiles] = useState({});
  const [homepageImagePreviews, setHomepageImagePreviews] = useState({});
  const [removeHomepageImages, setRemoveHomepageImages] = useState([]);

  const [brandingImageFiles, setBrandingImageFiles] = useState({});
  const [brandingImagePreviews, setBrandingImagePreviews] = useState({});
  const [removeBrandingImages, setRemoveBrandingImages] = useState([]);

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("bh-admin-theme") || "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;

    try {
      localStorage.setItem("bh-admin-theme", theme);
    } catch {
      // Theme remains active for this session.
    }
  }, [theme]);

  const [orderSearch, setOrderSearch] = useState("");
  const [orderCompletion, setOrderCompletion] = useState("all");
  const [orderStatus, setOrderStatus] = useState("all");
  const [orderPriority, setOrderPriority] = useState("all");
  const [orderDateRange, setOrderDateRange] = useState("all");
  const [orderFromDate, setOrderFromDate] = useState("");
  const [orderToDate, setOrderToDate] = useState("");
  const [orderSort, setOrderSort] = useState("newest");

  const [designFiles, setDesignFiles] = useState([]);
  const [designExistingImages, setDesignExistingImages] = useState([]);
  const [designServiceId, setDesignServiceId] = useState("");
  const [designTitle, setDesignTitle] = useState("");
  const [designDescription, setDesignDescription] = useState("");
  const [designPrice, setDesignPrice] = useState("");
  const [designActive, setDesignActive] = useState(true);
  const [designRecord, setDesignRecord] = useState(null);

  const [designSearch, setDesignSearch] = useState("");
  const [designFilterService, setDesignFilterService] = useState("all");
  const [designMinPrice, setDesignMinPrice] = useState("");
  const [designMaxPrice, setDesignMaxPrice] = useState("");
  const [designVisibility, setDesignVisibility] = useState("all");

  const [sectionSearch, setSectionSearch] = useState("");
  const [sectionStatus, setSectionStatus] = useState("all");
  const [sectionDateFrom, setSectionDateFrom] = useState("");
  const [sectionDateTo, setSectionDateTo] = useState("");

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerDetails, setCustomerDetails] = useState({
    orders: [],
    appointments: [],
    complaints: [],
    payments: [],
  });
  const [customerDetailsLoading, setCustomerDetailsLoading] = useState(false);

  const [notificationTarget, setNotificationTarget] = useState("all");
  const [selectedCustomerIds, setSelectedCustomerIds] = useState([]);
  const [notificationSearch, setNotificationSearch] = useState("");
  const [notificationTitle, setNotificationTitle] = useState("");
  const [notificationMessage, setNotificationMessage] = useState("");

  const [analyticsRange, setAnalyticsRange] = useState("month");

  const loadData = useCallback(async (options = {}) => {
    const quiet = Boolean(options.quiet);

    if (!quiet) setLoading(true);
    setPageError("");

    try {
      const results = await Promise.all(
        TABLES.map(async (table) => {
          const { data: rows, error } = await supabase
            .from(table)
            .select("*")
            .order("created_at", { ascending: false })
            .limit(200);

          return { table, rows: rows || [], error };
        })
      );

      const nextData = {};
      const errors = [];

      results.forEach(({ table, rows, error }) => {
        nextData[table] = rows;
        if (error) errors.push(`${table}: ${error.message}`);
      });

      setData(nextData);

      const { data: settingRow, error: settingsError } = await supabase
        .from("website_settings")
        .select("settings")
        .eq("singleton_id", 1)
        .maybeSingle();

      if (!settingsError && settingRow?.settings) {
        const savedSettings = settingRow.settings;
        const savedCharges = savedSettings.urgent_charges_by_service || {};

        const normalizedCharges = Object.fromEntries(
          (nextData.services || []).map((service) => {
            const raw = savedCharges[service.id];
            const amount = Number(raw);

            const valid =
              raw !== undefined &&
              raw !== null &&
              raw !== "" &&
              Number.isFinite(amount) &&
              amount >= 0;

            return [
              service.id,
              valid ? amount : DEFAULT_URGENT_CHARGE,
            ];
          })
        );

        setSettings((previous) => ({
          ...previous,
          ...savedSettings,
          urgent_charges_by_service: normalizedCharges,
        }));

        setHomepage({
          ...DEFAULT_HOMEPAGE,
          ...(savedSettings.homepage || {}),
          featured_design_ids: Array.isArray(
            savedSettings.homepage?.featured_design_ids
          )
            ? savedSettings.homepage.featured_design_ids
            : [],
        });

        setBranding({
          ...DEFAULT_BRANDING,
          ...(savedSettings.branding || {}),
        });
      } else if (settingsError) {
        errors.push(`website settings: ${settingsError.message}`);
      }

      const { data: authData } = await supabase.auth.getUser();
      setCurrentUserId(authData?.user?.id || null);

      if (errors.length) {
        setPageError(
          `Some information could not be loaded. ${errors.join(" | ")}`
        );
      }
    } catch (error) {
      setPageError(error.message || "Could not load dashboard information.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadData({ quiet: true });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [loadData]);

  const orders = data.orders || [];
  const customers = data.profiles || [];
  const appointments = data.appointments || [];
  const payments = data.payments || [];
  const complaints = data.complaints || [];
  const services = data.services || [];
  const designs = data.designs || [];
  const contactEnquiries = data.contact_enquiries || [];

  const featuredDesignIds = Array.isArray(homepage.featured_design_ids)
    ? homepage.featured_design_ids
    : [];

  const rows = useMemo(() => {
    if (activePage === "customers") return customers;
    if (activePage === "activity") return data.admin_activity_logs || [];
    return data[activePage] || [];
  }, [activePage, customers, data]);

  const filteredOrders = useMemo(() => {
    const search = orderSearch.trim().toLowerCase();
    const now = new Date();

    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const week = new Date(today);
    const day = week.getDay();
    week.setDate(week.getDate() - (day === 0 ? 6 : day - 1));

    const month = new Date(now.getFullYear(), now.getMonth(), 1);

    let result = [...orders];

    if (orderCompletion === "completed") {
      result = result.filter((order) => order.status === "completed");
    } else if (orderCompletion === "remaining") {
      result = result.filter(
        (order) => !["completed", "cancelled"].includes(order.status)
      );
    }

    if (orderStatus !== "all") {
      result = result.filter((order) => order.status === orderStatus);
    }

    if (orderPriority !== "all") {
      result = result.filter((order) => order.priority === orderPriority);
    }

    if (orderDateRange !== "all") {
      result = result.filter((order) => {
        const date = new Date(order.created_at);
        if (Number.isNaN(date.getTime())) return false;

        if (orderDateRange === "today") return date >= today;
        if (orderDateRange === "week") return date >= week;
        if (orderDateRange === "month") return date >= month;

        if (orderDateRange === "custom") {
          if (
            orderFromDate &&
            date < new Date(`${orderFromDate}T00:00:00`)
          ) {
            return false;
          }

          if (
            orderToDate &&
            date > new Date(`${orderToDate}T23:59:59`)
          ) {
            return false;
          }
        }

        return true;
      });
    }

    if (search) {
      result = result.filter((order) => {
        const customer = customers.find(
          (item) => item.id === order.customer_id
        );

        const searchable = [
          order.order_number,
          order.id,
          order.customer_id,
          customer?.full_name,
          customer?.phone,
          customer?.email,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchable.includes(search);
      });
    }

    result.sort((a, b) => {
      if (orderSort === "oldest") {
        return new Date(a.created_at) - new Date(b.created_at);
      }

      if (orderSort === "deadline") {
        const aDate = a.confirmed_completion_date
          ? new Date(a.confirmed_completion_date).getTime()
          : Number.MAX_SAFE_INTEGER;

        const bDate = b.confirmed_completion_date
          ? new Date(b.confirmed_completion_date).getTime()
          : Number.MAX_SAFE_INTEGER;

        return aDate - bDate;
      }

      return new Date(b.created_at) - new Date(a.created_at);
    });

    return result;
  }, [
    orders,
    customers,
    orderSearch,
    orderCompletion,
    orderStatus,
    orderPriority,
    orderDateRange,
    orderFromDate,
    orderToDate,
    orderSort,
  ]);

  const filteredDesigns = useMemo(() => {
    const search = designSearch.trim().toLowerCase();
    const min = designMinPrice === "" ? null : Number(designMinPrice);
    const max = designMaxPrice === "" ? null : Number(designMaxPrice);

    return designs.filter((design) => {
      const searchable = [
        design.title,
        design.description,
        design.category,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const price =
        design.price === null || design.price === undefined
          ? null
          : Number(design.price);

      return (
        (!search || searchable.includes(search)) &&
        (designFilterService === "all" ||
          design.service_id === designFilterService) &&
        (designVisibility === "all" ||
          (designVisibility === "visible" && design.is_active) ||
          (designVisibility === "hidden" && !design.is_active)) &&
        (min === null || (price !== null && price >= min)) &&
        (max === null || (price !== null && price <= max))
      );
    });
  }, [
    designs,
    designSearch,
    designFilterService,
    designMinPrice,
    designMaxPrice,
    designVisibility,
  ]);

  const filteredRows = useMemo(() => {
    if (activePage === "orders" || activePage === "designs") return rows;

    const search = sectionSearch.trim().toLowerCase();

    return rows.filter((record) => {
      const searchable = Object.values(record)
        .filter((value) => value !== null && value !== undefined)
        .map((value) =>
          typeof value === "object" ? JSON.stringify(value) : String(value)
        )
        .join(" ")
        .toLowerCase();

      const statusValue =
        record.status ||
        record.verification_status ||
        record.invoice_status ||
        "";

      const dateValue = record.created_at || record.requested_date;
      const date = dateValue ? new Date(dateValue) : null;

      return (
        (!search || searchable.includes(search)) &&
        (sectionStatus === "all" || statusValue === sectionStatus) &&
        (!sectionDateFrom ||
          (date && date >= new Date(`${sectionDateFrom}T00:00:00`))) &&
        (!sectionDateTo ||
          (date && date <= new Date(`${sectionDateTo}T23:59:59`)))
      );
    });
  }, [
    activePage,
    rows,
    sectionSearch,
    sectionStatus,
    sectionDateFrom,
    sectionDateTo,
  ]);

  const stats = useMemo(() => {
    const verifiedRevenue = payments
      .filter((payment) => payment.verification_status === "verified")
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

    return [
      { label: "Customers loaded", value: customers.length },
      { label: "Orders loaded", value: orders.length },
      {
        label: "Verified payment total",
        value: `₹${verifiedRevenue.toLocaleString("en-IN")}`,
      },
      {
        label: "Pending payments",
        value: payments.filter(
          (item) => item.verification_status === "pending"
        ).length,
      },
      {
        label: "Pending appointments",
        value: appointments.filter((item) => item.status === "pending").length,
      },
      {
        label: "Open complaints",
        value: complaints.filter((item) => item.status === "open").length,
      },
    ];
  }, [customers, orders, payments, appointments, complaints]);

  const analytics = useMemo(() => {
    const now = new Date();
    let start = new Date(0);

    if (analyticsRange === "today") {
      start = new Date(now);
      start.setHours(0, 0, 0, 0);
    } else if (analyticsRange === "week") {
      start = new Date(now);
      start.setDate(now.getDate() - 7);
    } else if (analyticsRange === "month") {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (analyticsRange === "year") {
      start = new Date(now.getFullYear(), 0, 1);
    }

    const withinRange = (record) =>
      record.created_at && new Date(record.created_at) >= start;

    const rangeOrders = orders.filter(withinRange);
    const rangePayments = payments.filter(withinRange);
    const rangeAppointments = appointments.filter(withinRange);

    const revenue = rangePayments
      .filter((item) => item.verification_status === "verified")
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);

    const statusCounts = STATUS_OPTIONS.orderStatus.map((status) => ({
      status,
      count: rangeOrders.filter((order) => order.status === status).length,
    }));

    return {
      orders: rangeOrders.length,
      revenue,
      appointments: rangeAppointments.length,
      statusCounts,
    };
  }, [analyticsRange, orders, payments, appointments]);

  async function writeActivity(action, table, recordId, oldValues, newValues) {
    try {
      const { error } = await supabase.from("admin_activity_logs").insert({
        admin_id: currentUserId,
        action,
        table_name: table,
        record_id: recordId || null,
        old_values: oldValues || null,
        new_values: newValues || null,
      });

      if (error) console.warn("Activity log:", error.message);
    } catch (error) {
      console.warn("Activity log could not be saved:", error);
    }
  }

  function openForm(table, record = null) {
    const fields = record ? FIELDS[table] : CREATE_FIELDS[table];
    if (!fields) return;

    const values = {};

    fields.forEach((field) => {
      const existing = record?.[field.name];

      if (existing !== undefined && existing !== null) {
        values[field.name] =
          field.type === "datetime-local" && existing
            ? String(existing).slice(0, 16)
            : existing;
      } else if (field.defaultValue !== undefined) {
        values[field.name] = field.defaultValue;
      } else {
        values[field.name] = field.type === "checkbox" ? false : "";
      }
    });

    setFormValues(values);
    setServiceImageFile(null);
    setRemoveServiceImage(false);
    setModal({ table, record });
    setNotice("");
  }

  function closeForm() {
    if (saving) return;
    setModal(null);
    setFormValues({});
    setServiceImageFile(null);
    setRemoveServiceImage(false);
  }

  function updateFormField(name, value) {
    setFormValues((previous) => ({ ...previous, [name]: value }));
  }

  async function uploadImage(file, folder) {
    if (!file) return null;

    if (!file.type.startsWith("image/")) {
      throw new Error("Please select a valid image file.");
    }

    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${folder}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

    const { error } = await supabase.storage
      .from("design-images")
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      });

    if (error) throw new Error(`Image upload failed: ${error.message}`);

    const { data: publicData } = supabase.storage
      .from("design-images")
      .getPublicUrl(path);

    if (!publicData?.publicUrl) {
      throw new Error("Could not get the uploaded image URL.");
    }

    return publicData.publicUrl;
  }

  async function saveRecord(event) {
    event.preventDefault();
    if (!modal) return;

    setSaving(true);
    setNotice("");

    const { table, record } = modal;
    const fields = record ? FIELDS[table] : CREATE_FIELDS[table];
    const payload = {};

    fields.forEach((field) => {
      const value = formValues[field.name];

      if (field.type === "checkbox") {
        payload[field.name] = Boolean(value);
      } else if (field.type === "number") {
        payload[field.name] = value === "" ? null : Number(value);
      } else if (field.type === "datetime-local") {
        payload[field.name] = value ? new Date(value).toISOString() : null;
      } else {
        payload[field.name] = value === "" ? null : value;
      }
    });

    try {
      if (table === "services") {
        if (serviceImageFile) {
          payload.cover_image_url = await uploadImage(
            serviceImageFile,
            "services"
          );
        } else if (removeServiceImage) {
          payload.cover_image_url = null;
        }
      }

      if (table === "invoices") {
        const total = Number(payload.total_amount || 0);
        const advance = Number(payload.advance_amount || 0);

        if (advance > total) {
          throw new Error(
            "Advance amount cannot be greater than the total amount."
          );
        }

        payload.balance_amount = Math.max(0, total - advance);
      }

      if (
        table === "payments" &&
        payload.verification_status === "verified"
      ) {
        payload.verified_by = currentUserId;
        payload.verified_at = new Date().toISOString();
      }

      if (table === "quotations" && payload.status === "approved") {
        payload.approved_at = new Date().toISOString();
      }

      const result = record
        ? await supabase
            .from(table)
            .update(payload)
            .eq("id", record.id)
            .select()
            .single()
        : await supabase.from(table).insert(payload).select().single();

      if (result.error) throw result.error;

      await writeActivity(
        record ? "Updated record" : "Created record",
        table,
        result.data?.id,
        record,
        payload
      );

      setModal(null);
      setFormValues({});
      setServiceImageFile(null);
      setRemoveServiceImage(false);
      setNotice("Saved successfully.");
      await loadData({ quiet: true });
    } catch (error) {
      setNotice(`Could not save: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteRecord(table, record) {
    const label =
      record.name || record.title || record.invoice_number || record.id;

    if (
      !window.confirm(
        `Are you sure you want to delete "${label}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setNotice("");

    const { error } = await supabase
      .from(table)
      .delete()
      .eq("id", record.id);

    if (error) {
      setNotice(`Could not delete: ${error.message}`);
      return;
    }

    await writeActivity("Deleted record", table, record.id, record, null);
    setNotice("Record deleted successfully.");
    await loadData({ quiet: true });
  }

  // ---------------- WEBSITE SETTINGS SAVE ----------------

  async function saveSettings(event) {
    event.preventDefault();
    setSaving(true);
    setNotice("");

    try {
      const { data: currentRow, error: readError } = await supabase
        .from("website_settings")
        .select("settings")
        .eq("singleton_id", 1)
        .maybeSingle();

      if (readError) throw readError;

      const existingSettings = currentRow?.settings || {};
      const updatedHomepage = { ...homepage };
      const updatedBranding = { ...branding };

      const urgentChargesByService = {};

      for (const service of services) {
        const raw = settings.urgent_charges_by_service?.[service.id];

        if (
          raw === undefined ||
          raw === null ||
          String(raw).trim() === "" ||
          !Number.isFinite(Number(raw)) ||
          Number(raw) < 0
        ) {
          throw new Error(
            `Enter a valid urgent charge (₹0 or above) for ${service.name}.`
          );
        }

        urgentChargesByService[service.id] = Number(raw);
      }

      for (const field of HOMEPAGE_IMAGE_FIELDS) {
        const file = homepageImageFiles[field.name];

        if (file) {
          updatedHomepage[field.name] = await uploadImage(file, "homepage");
        } else if (removeHomepageImages.includes(field.name)) {
          updatedHomepage[field.name] = "";
        }
      }

      for (const field of BRANDING_IMAGE_FIELDS) {
        const file = brandingImageFiles[field.name];

        if (file) {
          updatedBranding[field.name] = await uploadImage(file, "branding");
        } else if (removeBrandingImages.includes(field.name)) {
          updatedBranding[field.name] = "";
        }
      }

      const combinedSettings = {
        ...existingSettings,
        ...settings,
        urgent_charges_by_service: urgentChargesByService,
        homepage: {
          ...(existingSettings.homepage || {}),
          ...updatedHomepage,
          featured_design_ids: Array.isArray(
            updatedHomepage.featured_design_ids
          )
            ? updatedHomepage.featured_design_ids
            : [],
        },
        branding: {
          ...(existingSettings.branding || {}),
          ...updatedBranding,
        },
      };

      const { error } = await supabase
        .from("website_settings")
        .update({
          settings: combinedSettings,
          updated_at: new Date().toISOString(),
          updated_by: currentUserId,
        })
        .eq("singleton_id", 1);

      if (error) throw error;

      setSettings((previous) => ({
        ...previous,
        urgent_charges_by_service: urgentChargesByService,
      }));

      setHomepage(updatedHomepage);
      setBranding(updatedBranding);

      setHomepageImageFiles({});
      setHomepageImagePreviews({});
      setRemoveHomepageImages([]);

      setBrandingImageFiles({});
      setBrandingImagePreviews({});
      setRemoveBrandingImages([]);

      await writeActivity(
        "Updated website settings, homepage, branding and urgent service charges",
        "website_settings",
        null,
        existingSettings,
        combinedSettings
      );

      window.dispatchEvent(new Event("bh-homepage-updated"));
      window.dispatchEvent(new Event("bh-branding-updated"));

      setNotice(
        "Website settings, homepage, branding and urgent service charges saved successfully."
      );
    } catch (error) {
      setNotice(`Settings could not be saved: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  // ---------------- HOMEPAGE FEATURED DESIGNS SAVE ----------------

  function toggleFeaturedDesign(designId, checked) {
    setHomepage((previous) => {
      const currentIds = Array.isArray(previous.featured_design_ids)
        ? previous.featured_design_ids
        : [];

      const nextIds = checked
        ? [...currentIds.filter((id) => id !== designId), designId]
        : currentIds.filter((id) => id !== designId);

      return {
        ...previous,
        featured_design_ids: nextIds,
      };
    });
  }

  async function saveFeaturedDesigns() {
    setSaving(true);
    setNotice("");

    try {
      const selectedIds = Array.isArray(homepage.featured_design_ids)
        ? homepage.featured_design_ids
        : [];

      // Keep only IDs that still belong to existing design records.
      // Inactive designs may remain selected, but the homepage must filter
      // them out until they are active again.
      const validIds = selectedIds.filter((id) =>
        designs.some((design) => design.id === id)
      );

      const { data: currentRow, error: readError } = await supabase
        .from("website_settings")
        .select("settings")
        .eq("singleton_id", 1)
        .maybeSingle();

      if (readError) throw readError;
      if (!currentRow) {
        throw new Error(
          "The website_settings record was not found. Please check that the settings record exists."
        );
      }

      const existingSettings = currentRow.settings || {};
      const existingHomepage = existingSettings.homepage || {};

      const updatedHomepage = {
        ...existingHomepage,
        ...homepage,
        featured_design_ids: validIds,
      };

      const combinedSettings = {
        ...existingSettings,
        homepage: updatedHomepage,
      };

      const { error: updateError } = await supabase
        .from("website_settings")
        .update({
          settings: combinedSettings,
          updated_at: new Date().toISOString(),
          updated_by: currentUserId,
        })
        .eq("singleton_id", 1);

      if (updateError) throw updateError;

      setHomepage((previous) => ({
        ...previous,
        featured_design_ids: validIds,
      }));

      await writeActivity(
        "Updated homepage featured designs",
        "website_settings",
        null,
        existingHomepage.featured_design_ids || [],
        validIds
      );

      window.dispatchEvent(new Event("bh-homepage-updated"));

      setNotice(
        `Homepage featured design selection saved successfully. ${validIds.length} design(s) selected.`
      );
    } catch (error) {
      setNotice(`Featured designs could not be saved: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  // ---------------- DESIGN GALLERY ----------------

  function openDesignForm(record = null) {
    setDesignRecord(record);
    setDesignTitle(record?.title || "");
    setDesignDescription(record?.description || "");
    setDesignServiceId(record?.service_id || "");
    setDesignPrice(
      record?.price === null || record?.price === undefined
        ? ""
        : String(record.price)
    );
    setDesignActive(record?.is_active ?? true);
    setDesignExistingImages(record ? getDesignImages(record) : []);
    setDesignFiles([]);
    setModal({ type: "design" });
    setNotice("");
  }

  function closeDesignForm() {
    if (saving) return;
    setModal(null);
    setDesignFiles([]);
    setDesignExistingImages([]);
    setDesignRecord(null);
    setDesignPrice("");
  }

  function handleDesignFiles(event) {
    const files = Array.from(event.target.files || []);
    const validFiles = files.filter((file) => file.type.startsWith("image/"));

    if (validFiles.length !== files.length) {
      setNotice("Only image files can be uploaded.");
    }

    setDesignFiles((previous) => [...previous, ...validFiles]);
    event.target.value = "";
  }

  function removeNewDesignFile(index) {
    setDesignFiles((previous) => previous.filter((_, i) => i !== index));
  }

  async function saveDesign(event) {
    event.preventDefault();

    if (!designTitle.trim()) {
      setNotice("Please enter a design title.");
      return;
    }

    if (!designServiceId) {
      setNotice("Please select a service for this design.");
      return;
    }

    const priceText = designPrice.trim();

    if (
      priceText !== "" &&
      (!Number.isFinite(Number(priceText)) || Number(priceText) < 0)
    ) {
      setNotice("Enter a valid non-negative design price.");
      return;
    }

    setSaving(true);
    setNotice("");

    try {
      const selectedService = services.find(
        (service) => service.id === designServiceId
      );

      if (!selectedService) {
        throw new Error(
          "Selected service was not found. Refresh and try again."
        );
      }

      const uploadedUrls = [];

      for (const file of designFiles) {
        uploadedUrls.push(await uploadImage(file, "designs"));
      }

      const allImages = [...designExistingImages, ...uploadedUrls];

      if (!allImages.length) {
        throw new Error("Please add at least one design image.");
      }

      const payload = {
        title: designTitle.trim(),
        description: designDescription.trim() || null,
        service_id: selectedService.id,
        category: selectedService.name,
        price: priceText === "" ? null : Number(priceText),
        is_active: designActive,
        image_urls: allImages,
        image_url: allImages[0] || null,
      };

      const result = designRecord
        ? await supabase
            .from("designs")
            .update(payload)
            .eq("id", designRecord.id)
            .select()
            .single()
        : await supabase
            .from("designs")
            .insert(payload)
            .select()
            .single();

      if (result.error) throw result.error;

      await writeActivity(
        designRecord ? "Updated design" : "Added design",
        "designs",
        result.data?.id,
        designRecord,
        payload
      );

      setModal(null);
      setDesignFiles([]);
      setDesignExistingImages([]);
      setDesignRecord(null);
      setDesignPrice("");
      setNotice("Design saved successfully.");
      await loadData({ quiet: true });
    } catch (error) {
      setNotice(`Could not save design: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  // ---------------- CUSTOMER DETAILS ----------------

  async function openCustomerDetails(customer) {
    setSelectedCustomer(customer);
    setCustomerDetailsLoading(true);

    setCustomerDetails({
      orders: [],
      appointments: [],
      complaints: [],
      payments: [],
    });

    try {
      const [
        orderResult,
        appointmentResult,
        complaintResult,
      ] = await Promise.all([
        supabase
          .from("orders")
          .select("*")
          .eq("customer_id", customer.id)
          .order("created_at", { ascending: false }),

        supabase
          .from("appointments")
          .select("*")
          .eq("customer_id", customer.id)
          .order("created_at", { ascending: false }),

        supabase
          .from("complaints")
          .select("*")
          .eq("customer_id", customer.id)
          .order("created_at", { ascending: false }),
      ]);

      const customerOrders = orderResult.data || [];
      let customerPayments = [];

      if (customerOrders.length) {
        const orderIds = customerOrders.map((order) => order.id);

        const paymentResult = await supabase
          .from("payments")
          .select("*")
          .in("order_id", orderIds);

        if (paymentResult.error) throw paymentResult.error;
        customerPayments = paymentResult.data || [];
      }

      const errors = [
        orderResult.error,
        appointmentResult.error,
        complaintResult.error,
      ].filter(Boolean);

      if (errors.length) throw errors[0];

      setCustomerDetails({
        orders: customerOrders,
        appointments: appointmentResult.data || [],
        complaints: complaintResult.data || [],
        payments: customerPayments,
      });
    } catch (error) {
      setNotice(`Could not load customer details: ${error.message}`);
    } finally {
      setCustomerDetailsLoading(false);
    }
  }

  // ---------------- NOTIFICATIONS ----------------

  const notificationCustomers = useMemo(() => {
    const search = notificationSearch.trim().toLowerCase();

    if (!search) return customers;

    return customers.filter((customer) =>
      [customer.full_name, customer.email, customer.phone]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search)
    );
  }, [customers, notificationSearch]);

  function toggleNotificationCustomer(customerId) {
    setSelectedCustomerIds((previous) =>
      previous.includes(customerId)
        ? previous.filter((id) => id !== customerId)
        : [...previous, customerId]
    );
  }

  async function sendNotifications(event) {
    event.preventDefault();

    if (!notificationTitle.trim() || !notificationMessage.trim()) {
      setNotice("Please enter both a notification title and message.");
      return;
    }

    const recipientIds =
      notificationTarget === "all"
        ? customers.map((customer) => customer.id)
        : selectedCustomerIds;

    if (!recipientIds.length) {
      setNotice("Please select at least one customer.");
      return;
    }

    if (
      !window.confirm(
        `Create an in-app notification for ${recipientIds.length} customer(s)?`
      )
    ) {
      return;
    }

    setSaving(true);
    setNotice("");

    try {
      const notificationRows = recipientIds.map((customerId) => ({
        customer_id: customerId,
        title: notificationTitle.trim(),
        message: notificationMessage.trim(),
        is_read: false,
      }));

      const { error } = await supabase
        .from("notifications")
        .insert(notificationRows);

      if (error) throw error;

      await writeActivity(
        "Sent in-app notifications",
        "notifications",
        null,
        null,
        {
          recipient_count: recipientIds.length,
          title: notificationTitle.trim(),
        }
      );

      setNotificationTitle("");
      setNotificationMessage("");
      setSelectedCustomerIds([]);

      setNotice(
        `In-app notification records created for ${recipientIds.length} customer(s). This does not send WhatsApp or email messages.`
      );

      await loadData({ quiet: true });
    } catch (error) {
      setNotice(`Notifications could not be created: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  // ---------------- GENERIC FORM FIELDS ----------------

  function renderField(field) {
    const value = formValues[field.name] ?? "";

    if (field.type === "checkbox") {
      return (
        <label className="bh-admin-checkbox" key={field.name}>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) =>
              updateFormField(field.name, event.target.checked)
            }
          />
          <span>{field.label}</span>
        </label>
      );
    }

    if (field.type === "textarea") {
      return (
        <label className="bh-admin-field" key={field.name}>
          <span>{field.label}</span>
          <textarea
            value={value}
            required={field.required}
            rows={3}
            onChange={(event) =>
              updateFormField(field.name, event.target.value)
            }
          />
        </label>
      );
    }

    if (field.type === "select") {
      return (
        <label className="bh-admin-field" key={field.name}>
          <span>{field.label}</span>
          <select
            value={value}
            required={field.required}
            onChange={(event) =>
              updateFormField(field.name, event.target.value)
            }
          >
            <option value="">Choose...</option>
            {(field.options || []).map((option) => (
              <option value={option} key={option}>
                {formatLabel(option)}
              </option>
            ))}
          </select>
        </label>
      );
    }

    return (
      <label className="bh-admin-field" key={field.name}>
        <span>{field.label}</span>
        <input
          type={field.type || "text"}
          value={value}
          required={field.required}
          min={field.type === "number" ? 0 : undefined}
          onChange={(event) =>
            updateFormField(field.name, event.target.value)
          }
        />
      </label>
    );
  }

  // ---------------- TABLES ----------------

  function getColumns(page) {
    const columns = {
      orders: [
        "order_number",
        "customer_id",
        "status",
        "priority",
        "estimated_price",
        "final_price",
        "confirmed_completion_date",
        "created_at",
      ],
      appointments: [
        "customer_id",
        "appointment_type",
        "requested_date",
        "requested_time",
        "status",
      ],
      services: [
        "name",
        "description",
        "display_order",
        "is_active",
        "cover_image_url",
      ],
      designs: ["title", "category", "price", "is_active"],
      customers: ["full_name", "email", "phone", "created_at"],
      payments: [
        "order_id",
        "amount",
        "payment_method",
        "verification_status",
        "created_at",
      ],
      quotations: [
        "order_id",
        "amount",
        "status",
        "approval_deadline",
      ],
      invoices: [
        "invoice_number",
        "order_id",
        "total_amount",
        "advance_amount",
        "balance_amount",
        "invoice_status",
      ],
      complaints: [
        "subject",
        "customer_id",
        "status",
        "admin_response",
        "created_at",
      ],
      delivery_disputes: [
        "order_id",
        "customer_id",
        "status",
        "description",
      ],
      notifications: [
        "customer_id",
        "title",
        "message",
        "is_read",
        "created_at",
      ],
      activity: [
        "action",
        "table_name",
        "record_id",
        "created_at",
      ],
    };

    return columns[page] || [];
  }

  function renderTable() {
    const columns = getColumns(activePage);
    const displayRows =
      activePage === "orders" ? filteredOrders : filteredRows;

    if (!displayRows.length) {
      return (
        <div className="bh-admin-empty">
          <span className="bh-admin-empty-icon">▤</span>
          <h3>No records found</h3>
          <p>There are no records matching this view.</p>
        </div>
      );
    }

    return (
      <div className="bh-admin-table-wrap">
        <table className="bh-admin-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{formatLabel(column)}</th>
              ))}
              {activePage !== "activity" && <th>Actions</th>}
            </tr>
          </thead>

          <tbody>
            {displayRows.map((record) => (
              <tr key={record.id}>
                {columns.map((column) => (
                  <td key={column}>
                    {activePage === "customers" && column === "full_name" ? (
                      <button
                        type="button"
                        className="bh-admin-link-btn"
                        onClick={() => openCustomerDetails(record)}
                      >
                        {record.full_name || "Customer"}
                      </button>
                    ) : activePage === "services" &&
                      column === "cover_image_url" ? (
                      record.cover_image_url ? (
                        <button
                          type="button"
                          className="bh-admin-service-thumb-button"
                          onClick={() =>
                            setPreviewImage(
                              getPublicImageUrl(record.cover_image_url)
                            )
                          }
                        >
                          <img
                            src={getPublicImageUrl(record.cover_image_url)}
                            alt={record.name || "Service"}
                          />
                          <span>View image</span>
                        </button>
                      ) : (
                        "No image"
                      )
                    ) : [
                        "price",
                        "estimated_price",
                        "final_price",
                        "amount",
                        "total_amount",
                        "advance_amount",
                        "balance_amount",
                      ].includes(column) ? (
                      record[column] === null ||
                      record[column] === undefined ? (
                        "—"
                      ) : (
                        `₹${Number(record[column]).toLocaleString("en-IN")}`
                      )
                    ) : [
                        "created_at",
                        "requested_date",
                        "confirmed_completion_date",
                        "approval_deadline",
                      ].includes(column) ? (
                      formatDate(record[column])
                    ) : (
                      displayValue(record[column])
                    )}
                  </td>
                ))}

                {activePage !== "activity" && (
                  <td>
                    <div className="bh-admin-row-actions">
                      {activePage === "customers" && (
                        <button
                          type="button"
                          className="bh-admin-small-btn"
                          onClick={() => openCustomerDetails(record)}
                        >
                          View details
                        </button>
                      )}

                      {FIELDS[activePage] && (
                        <button
                          type="button"
                          className="bh-admin-small-btn"
                          onClick={() => openForm(activePage, record)}
                        >
                          Edit
                        </button>
                      )}

                      {(activePage === "services" ||
                        activePage === "designs") && (
                        <button
                          type="button"
                          className="bh-admin-small-btn bh-admin-danger-btn"
                          onClick={() => deleteRecord(activePage, record)}
                        >
                          Delete
                        </button>
                      )}

                      {activePage === "designs" && (
                        <button
                          type="button"
                          className="bh-admin-small-btn"
                          onClick={() => openDesignForm(record)}
                        >
                          Edit images
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // ---------------- ORDER FILTERS ----------------

  function renderOrderFilters() {
    return (
      <div className="bh-admin-filters">
        <input
          type="search"
          placeholder="Search order number, customer, phone..."
          value={orderSearch}
          onChange={(event) => setOrderSearch(event.target.value)}
        />

        <select
          value={orderCompletion}
          onChange={(event) => setOrderCompletion(event.target.value)}
        >
          <option value="all">All orders</option>
          <option value="completed">Completed</option>
          <option value="remaining">Remaining</option>
        </select>

        <select
          value={orderStatus}
          onChange={(event) => setOrderStatus(event.target.value)}
        >
          <option value="all">All statuses</option>
          {STATUS_OPTIONS.orderStatus.map((status) => (
            <option value={status} key={status}>
              {formatLabel(status)}
            </option>
          ))}
        </select>

        <select
          value={orderPriority}
          onChange={(event) => setOrderPriority(event.target.value)}
        >
          <option value="all">All priorities</option>
          <option value="normal">Normal</option>
          <option value="urgent">Urgent</option>
        </select>

        <select
          value={orderDateRange}
          onChange={(event) => setOrderDateRange(event.target.value)}
        >
          <option value="all">All dates</option>
          <option value="today">Today</option>
          <option value="week">This week</option>
          <option value="month">This month</option>
          <option value="custom">Custom range</option>
        </select>

        <select
          value={orderSort}
          onChange={(event) => setOrderSort(event.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="deadline">Completion date</option>
        </select>

        {orderDateRange === "custom" && (
          <>
            <label className="bh-admin-field">
              <span>From</span>
              <input
                type="date"
                value={orderFromDate}
                onChange={(event) => setOrderFromDate(event.target.value)}
              />
            </label>

            <label className="bh-admin-field">
              <span>To</span>
              <input
                type="date"
                value={orderToDate}
                onChange={(event) => setOrderToDate(event.target.value)}
              />
            </label>
          </>
        )}

        <button
          type="button"
          className="bh-admin-secondary-btn"
          onClick={() => {
            setOrderSearch("");
            setOrderCompletion("all");
            setOrderStatus("all");
            setOrderPriority("all");
            setOrderDateRange("all");
            setOrderFromDate("");
            setOrderToDate("");
            setOrderSort("newest");
          }}
        >
          Clear filters
        </button>

        <span className="bh-admin-filter-count">
          Showing {filteredOrders.length} of {orders.length} loaded orders
        </span>
      </div>
    );
  }

  // ---------------- GENERAL SECTION FILTERS ----------------

  function renderSectionFilters() {
    const statusOptionsByPage = {
      appointments: STATUS_OPTIONS.appointmentStatus,
      payments: STATUS_OPTIONS.paymentStatus,
      quotations: STATUS_OPTIONS.quotationStatus,
      invoices: STATUS_OPTIONS.invoiceStatus,
      complaints: STATUS_OPTIONS.complaintStatus,
      delivery_disputes: STATUS_OPTIONS.disputeStatus,
    };

    const statusOptions = statusOptionsByPage[activePage] || [];

    return (
      <div className="bh-admin-filters bh-admin-general-filters">
        <input
          type="search"
          placeholder={`Search ${TITLES[activePage] || "records"}...`}
          value={sectionSearch}
          onChange={(event) => setSectionSearch(event.target.value)}
        />

        {statusOptions.length > 0 && (
          <select
            value={sectionStatus}
            onChange={(event) => setSectionStatus(event.target.value)}
          >
            <option value="all">All statuses</option>
            {statusOptions.map((status) => (
              <option value={status} key={status}>
                {formatLabel(status)}
              </option>
            ))}
          </select>
        )}

        <label className="bh-admin-field">
          <span>From date</span>
          <input
            type="date"
            value={sectionDateFrom}
            onChange={(event) => setSectionDateFrom(event.target.value)}
          />
        </label>

        <label className="bh-admin-field">
          <span>To date</span>
          <input
            type="date"
            value={sectionDateTo}
            onChange={(event) => setSectionDateTo(event.target.value)}
          />
        </label>

        <button
          type="button"
          className="bh-admin-secondary-btn"
          onClick={() => {
            setSectionSearch("");
            setSectionStatus("all");
            setSectionDateFrom("");
            setSectionDateTo("");
          }}
        >
          Clear filters
        </button>

        <span className="bh-admin-filter-count">
          Showing {filteredRows.length} of {rows.length} loaded records
        </span>
      </div>
    );
  }

  // ---------------- CONTACT ENQUIRIES ----------------

  function renderContactEnquiries() {
    const enquiries = filteredRows;

    if (!enquiries.length) {
      return (
        <div className="bh-admin-empty">
          <span className="bh-admin-empty-icon">✉</span>
          <h3>No contact enquiries found</h3>
          <p>
            Homepage contact form submissions will appear here when customers
            send them.
          </p>
        </div>
      );
    }

    return (
      <div className="bh-admin-enquiries-list">
        {enquiries.map((enquiry) => {
          const customerName =
            enquiry.name ||
            enquiry.full_name ||
            enquiry.customer_name ||
            enquiry.contact_name ||
            "Website visitor";

          const email =
            enquiry.email ||
            enquiry.customer_email ||
            enquiry.contact_email;

          const phone =
            enquiry.phone ||
            enquiry.customer_phone ||
            enquiry.contact_phone;

          const subject =
            enquiry.subject ||
            enquiry.topic ||
            enquiry.enquiry_type ||
            "General enquiry";

          const message =
            enquiry.message ||
            enquiry.enquiry ||
            enquiry.description ||
            enquiry.content ||
            "No message content was found in this record.";

          const submittedAt =
            enquiry.created_at ||
            enquiry.submitted_at ||
            enquiry.created_on;

          return (
            <article className="bh-admin-overview-panel" key={enquiry.id}>
              <div className="bh-admin-panel-heading">
                <div>
                  <h3>{customerName}</h3>
                  <p>{subject}</p>
                </div>
                <span>{formatDate(submittedAt)}</span>
              </div>

              <div className="bh-admin-customer-profile">
                <p>
                  <strong>Email:</strong>{" "}
                  {email ? (
                    <a href={`mailto:${email}`}>{email}</a>
                  ) : (
                    "—"
                  )}
                </p>

                <p>
                  <strong>Phone:</strong>{" "}
                  {phone ? (
                    <a href={`tel:${phone}`}>{phone}</a>
                  ) : (
                    "—"
                  )}
                </p>

                <p>
                  <strong>Subject:</strong> {displayValue(subject)}
                </p>
              </div>

              <div className="bh-admin-enquiry-message">
                <strong>Message</strong>
                <p style={{ whiteSpace: "pre-wrap" }}>{message}</p>
              </div>

              <p className="bh-admin-muted">
                Enquiry ID: {displayValue(enquiry.id)}
              </p>
            </article>
          );
        })}
      </div>
    );
  }

  // ---------------- DESIGN GALLERY ----------------

  function renderDesignGallery() {
    return (
      <div className="bh-admin-design-section">
        <div className="bh-admin-design-heading">
          <div>
            <h3>Design collection</h3>
            <p>
              Search designs, filter by service and price, manage design
              images and prices, and select which designs appear on the
              homepage.
            </p>
          </div>

          <button
            type="button"
            className="bh-admin-primary-btn"
            onClick={() => openDesignForm()}
          >
            + Add design
          </button>
        </div>

        {/* Homepage featured-design selection */}
        <div className="bh-admin-overview-panel">
          <div className="bh-admin-panel-heading">
            <div>
              <h3>Homepage Featured Designs</h3>
              <p>
                Select the designs that should appear in the Featured Designs
                section on your public homepage. The homepage will use only
                the first image of each selected design. Only active designs
                will be displayed.
              </p>
              <p>
                <strong>{featuredDesignIds.length}</strong> design(s) currently
                selected.
              </p>
            </div>

            <button
              type="button"
              className="bh-admin-primary-btn"
              onClick={saveFeaturedDesigns}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Featured Selection"}
            </button>
          </div>
        </div>

        <div className="bh-admin-filters bh-admin-design-filters">
          <input
            type="search"
            placeholder="Search design name or description..."
            value={designSearch}
            onChange={(event) => setDesignSearch(event.target.value)}
          />

          <select
            value={designFilterService}
            onChange={(event) => setDesignFilterService(event.target.value)}
          >
            <option value="all">All services</option>
            {services.map((service) => (
              <option value={service.id} key={service.id}>
                {service.name}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="0"
            placeholder="Minimum price ₹"
            value={designMinPrice}
            onChange={(event) => setDesignMinPrice(event.target.value)}
          />

          <input
            type="number"
            min="0"
            placeholder="Maximum price ₹"
            value={designMaxPrice}
            onChange={(event) => setDesignMaxPrice(event.target.value)}
          />

          <select
            value={designVisibility}
            onChange={(event) => setDesignVisibility(event.target.value)}
          >
            <option value="all">All designs</option>
            <option value="visible">Visible only</option>
            <option value="hidden">Hidden only</option>
          </select>

          <button
            type="button"
            className="bh-admin-secondary-btn"
            onClick={() => {
              setDesignSearch("");
              setDesignFilterService("all");
              setDesignMinPrice("");
              setDesignMaxPrice("");
              setDesignVisibility("all");
            }}
          >
            Clear filters
          </button>

          <span className="bh-admin-filter-count">
            Showing {filteredDesigns.length} of {designs.length} designs
          </span>
        </div>

        {!filteredDesigns.length ? (
          <div className="bh-admin-empty">
            <h3>No matching designs</h3>
            <p>Try changing or clearing your filters.</p>
          </div>
        ) : (
          <div className="bh-admin-design-grid">
            {filteredDesigns.map((design) => {
              const images = getDesignImages(design);
              const service = services.find(
                (item) => item.id === design.service_id
              );
              const isFeatured = featuredDesignIds.includes(design.id);

              return (
                <article className="bh-admin-design-card" key={design.id}>
                  <div className="bh-admin-design-card-images">
                    {images.length > 0 ? (
                      images.map((image, index) => (
                        <button
                          type="button"
                          className="bh-admin-design-image-button"
                          key={`${image}-${index}`}
                          onClick={() => setPreviewImage(image)}
                          title="Click to view full-size image"
                        >
                          <img
                            src={image}
                            alt={`${design.title} - Image ${index + 1}`}
                          />
                        </button>
                      ))
                    ) : (
                      <div className="bh-admin-design-placeholder">
                        No image
                      </div>
                    )}
                  </div>

                  <div className="bh-admin-design-card-body">
                    <h3>{design.title}</h3>
                    <p>
                      {service?.name || design.category || "Uncategorized"}
                    </p>

                    <strong>
                      {design.price === null || design.price === undefined
                        ? "Price not set"
                        : `₹${Number(design.price).toLocaleString("en-IN")}`}
                    </strong>

                    <span>{images.length} image(s)</span>
                    <span>{design.is_active ? "Visible" : "Hidden"}</span>

                    <label className="bh-admin-checkbox">
                      <input
                        type="checkbox"
                        checked={isFeatured}
                        disabled={!design.is_active && !isFeatured}
                        onChange={(event) =>
                          toggleFeaturedDesign(
                            design.id,
                            event.target.checked
                          )
                        }
                      />
                      <span>Show on Homepage</span>
                    </label>

                    {!design.is_active && (
                      <small>
                        Activate this design before adding it to the homepage.
                        If it is already selected, you can unselect it here.
                      </small>
                    )}

                    <div className="bh-admin-row-actions">
                      <button
                        type="button"
                        className="bh-admin-small-btn"
                        onClick={() => openDesignForm(design)}
                      >
                        Edit design
                      </button>

                      <button
                        type="button"
                        className="bh-admin-small-btn bh-admin-danger-btn"
                        onClick={() => deleteRecord("designs", design)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  function renderDesignModal() {
    return (
      <div
        className="bh-admin-modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeDesignForm();
        }}
      >
        <div
          className="bh-admin-modal bh-admin-design-modal"
          role="dialog"
          aria-modal="true"
        >
          <div className="bh-admin-modal-header">
            <div>
              <h2>{designRecord ? "Edit design" : "Add design"}</h2>
              <p>Choose the service, set the price and upload design images.</p>
            </div>

            <button
              type="button"
              className="bh-admin-modal-close"
              onClick={closeDesignForm}
              disabled={saving}
            >
              ×
            </button>
          </div>

          <form onSubmit={saveDesign}>
            <div className="bh-admin-form-grid">
              <label className="bh-admin-field">
                <span>Design title</span>
                <input
                  value={designTitle}
                  required
                  onChange={(event) => setDesignTitle(event.target.value)}
                />
              </label>

              <label className="bh-admin-field">
                <span>Service category</span>
                <select
                  value={designServiceId}
                  required
                  onChange={(event) => setDesignServiceId(event.target.value)}
                >
                  <option value="">Select service</option>
                  {services
                    .filter((service) => service.is_active)
                    .map((service) => (
                      <option value={service.id} key={service.id}>
                        {service.name}
                      </option>
                    ))}
                </select>
              </label>

              <label className="bh-admin-field">
                <span>Description</span>
                <textarea
                  rows={3}
                  value={designDescription}
                  onChange={(event) =>
                    setDesignDescription(event.target.value)
                  }
                />
              </label>

              <label className="bh-admin-field">
                <span>Design price (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Enter design price"
                  value={designPrice}
                  onChange={(event) => setDesignPrice(event.target.value)}
                />
                <small>Leave blank if this design has no fixed price.</small>
              </label>

              <label className="bh-admin-checkbox">
                <input
                  type="checkbox"
                  checked={designActive}
                  onChange={(event) => setDesignActive(event.target.checked)}
                />
                <span>Visible in customer gallery</span>
              </label>

              <label className="bh-admin-field bh-admin-file-field">
                <span>Choose images from your device</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleDesignFiles}
                />
              </label>
            </div>

            <h3 className="bh-admin-image-list-heading">Design images</h3>

            <div className="bh-admin-image-preview-grid">
              {designExistingImages.map((url, index) => (
                <div
                  className="bh-admin-image-preview"
                  key={`${url}-${index}`}
                >
                  <button
                    type="button"
                    className="bh-admin-preview-image-button"
                    onClick={() => setPreviewImage(url)}
                  >
                    <img src={url} alt={`Existing design ${index + 1}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDesignExistingImages((previous) =>
                        previous.filter((_, i) => i !== index)
                      )
                    }
                  >
                    Remove from design
                  </button>
                </div>
              ))}

              {designFiles.map((file, index) => {
                const previewUrl = URL.createObjectURL(file);

                return (
                  <div
                    className="bh-admin-image-preview"
                    key={`${file.name}-${index}`}
                  >
                    <button
                      type="button"
                      className="bh-admin-preview-image-button"
                      onClick={() => setPreviewImage(previewUrl)}
                    >
                      <img src={previewUrl} alt={file.name} />
                    </button>

                    <span>{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removeNewDesignFile(index)}
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="bh-admin-muted">
              Removing an existing image here removes its URL from this design.
              It does not delete the stored file from Supabase Storage.
            </p>

            <div className="bh-admin-modal-actions">
              <button
                type="button"
                className="bh-admin-secondary-btn"
                onClick={closeDesignForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="bh-admin-primary-btn"
                disabled={saving}
              >
                {saving ? "Uploading and saving..." : "Save design"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ---------------- CUSTOMER DETAILS MODAL ----------------

  function renderCustomerModal() {
    if (!selectedCustomer) return null;

    return (
      <div
        className="bh-admin-modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            setSelectedCustomer(null);
          }
        }}
      >
        <div
          className="bh-admin-modal bh-admin-customer-modal"
          role="dialog"
          aria-modal="true"
        >
          <div className="bh-admin-modal-header">
            <div>
              <h2>{selectedCustomer.full_name || "Customer details"}</h2>
              <p>Customer profile and related records</p>
            </div>

            <button
              type="button"
              className="bh-admin-modal-close"
              onClick={() => setSelectedCustomer(null)}
            >
              ×
            </button>
          </div>

          <div className="bh-admin-customer-profile">
            <p>
              <strong>Name:</strong>{" "}
              {displayValue(selectedCustomer.full_name)}
            </p>
            <p>
              <strong>Email:</strong> {displayValue(selectedCustomer.email)}
            </p>
            <p>
              <strong>Phone:</strong> {displayValue(selectedCustomer.phone)}
            </p>
            <p>
              <strong>Additional phone:</strong>{" "}
              {displayValue(selectedCustomer.additional_phone)}
            </p>
            <p>
              <strong>Customer since:</strong>{" "}
              {formatDate(selectedCustomer.created_at)}
            </p>
            <p>
              <strong>Customer ID:</strong> {selectedCustomer.id}
            </p>
          </div>

          {customerDetailsLoading ? (
            <div className="bh-admin-loading">
              Loading customer records...
            </div>
          ) : (
            <div className="bh-admin-customer-records">
              <h3>Orders ({customerDetails.orders.length})</h3>

              {customerDetails.orders.map((order) => (
                <div className="bh-admin-detail-row" key={order.id}>
                  <strong>Order #{order.order_number}</strong>
                  <span>{formatLabel(order.status)}</span>
                  <span>{formatDate(order.created_at)}</span>
                </div>
              ))}

              <h3>Appointments ({customerDetails.appointments.length})</h3>

              {customerDetails.appointments.map((appointment) => (
                <div className="bh-admin-detail-row" key={appointment.id}>
                  <strong>
                    {formatLabel(appointment.appointment_type)}
                  </strong>
                  <span>{formatLabel(appointment.status)}</span>
                  <span>{displayValue(appointment.requested_date)}</span>
                </div>
              ))}

              <h3>Complaints ({customerDetails.complaints.length})</h3>

              {customerDetails.complaints.map((complaint) => (
                <div className="bh-admin-detail-row" key={complaint.id}>
                  <strong>{displayValue(complaint.subject)}</strong>
                  <span>{formatLabel(complaint.status)}</span>
                </div>
              ))}

              <h3>Payments ({customerDetails.payments.length})</h3>

              {customerDetails.payments.map((payment) => (
                <div className="bh-admin-detail-row" key={payment.id}>
                  <strong>
                    ₹{Number(payment.amount || 0).toLocaleString("en-IN")}
                  </strong>
                  <span>{formatLabel(payment.verification_status)}</span>
                  <span>{formatDate(payment.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------- NOTIFICATION PAGE ----------------

  function renderNotifications() {
    return (
      <div className="bh-admin-notification-layout">
        <form
          className="bh-admin-notification-compose"
          onSubmit={sendNotifications}
        >
          <h3>Create customer notification</h3>
          <p>
            These records appear as in-app notifications. They do not send
            WhatsApp or email messages.
          </p>

          <label className="bh-admin-field">
            <span>Send to</span>
            <select
              value={notificationTarget}
              onChange={(event) => setNotificationTarget(event.target.value)}
            >
              <option value="all">
                All loaded customers ({customers.length})
              </option>
              <option value="selected">Selected customers</option>
            </select>
          </label>

          {notificationTarget === "selected" && (
            <div className="bh-admin-recipient-picker">
              <input
                type="search"
                placeholder="Search customers..."
                value={notificationSearch}
                onChange={(event) => setNotificationSearch(event.target.value)}
              />

              <p>{selectedCustomerIds.length} customer(s) selected</p>

              <div className="bh-admin-recipient-list">
                {notificationCustomers.map((customer) => (
                  <label key={customer.id}>
                    <input
                      type="checkbox"
                      checked={selectedCustomerIds.includes(customer.id)}
                      onChange={() =>
                        toggleNotificationCustomer(customer.id)
                      }
                    />

                    <span>
                      {customer.full_name || "Customer"}
                      <small>
                        {customer.phone || customer.email || customer.id}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <label className="bh-admin-field">
            <span>Notification title</span>
            <input
              value={notificationTitle}
              required
              onChange={(event) => setNotificationTitle(event.target.value)}
            />
          </label>

          <label className="bh-admin-field">
            <span>Message</span>
            <textarea
              rows={5}
              value={notificationMessage}
              required
              onChange={(event) => setNotificationMessage(event.target.value)}
            />
          </label>

          <button
            type="submit"
            className="bh-admin-primary-btn"
            disabled={saving || !customers.length}
          >
            {saving ? "Creating notifications..." : "Create notifications"}
          </button>
        </form>

        <div className="bh-admin-overview-panel">
          <h3>Recent notifications</h3>

          {(data.notifications || []).slice(0, 15).map((item) => {
            const customer = customers.find(
              (person) => person.id === item.customer_id
            );

            return (
              <div className="bh-admin-detail-row" key={item.id}>
                <strong>{item.title}</strong>
                <span>{customer?.full_name || item.customer_id}</span>
                <span>{formatDate(item.created_at)}</span>
              </div>
            );
          })}

          {!data.notifications?.length && (
            <p className="bh-admin-muted">No notifications found.</p>
          )}
        </div>
      </div>
    );
  }

  // ---------------- HOMEPAGE EDITOR ----------------

  function updateHomepageField(name, value) {
    setHomepage((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleHomepageImage(name, file) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setNotice("Please choose a valid image file.");
      return;
    }

    const previewUrl = URL.createObjectURL(file);

    setHomepageImageFiles((previous) => ({
      ...previous,
      [name]: file,
    }));

    setHomepageImagePreviews((previous) => ({
      ...previous,
      [name]: previewUrl,
    }));

    setRemoveHomepageImages((previous) =>
      previous.filter((item) => item !== name)
    );
  }

  function removeHomepageImage(name) {
    setHomepageImageFiles((previous) => {
      const next = { ...previous };
      delete next[name];
      return next;
    });

    setHomepageImagePreviews((previous) => {
      const next = { ...previous };
      delete next[name];
      return next;
    });

    setRemoveHomepageImages((previous) =>
      previous.includes(name) ? previous : [...previous, name]
    );
  }

  function undoRemoveHomepageImage(name) {
    setRemoveHomepageImages((previous) =>
      previous.filter((item) => item !== name)
    );
  }

  function renderHomepageEditor() {
    const fields = [
      ["hero_title_first", "Hero title - first line"],
      ["hero_title_second", "Hero title - second line"],
      ["hero_title_highlight", "Hero title - highlighted text"],
      ["hero_description", "Hero description"],
      ["hero_button_text", "Hero button text"],
      ["welcome_title", "Welcome section title"],
      ["welcome_description", "Welcome section description"],
      ["services_title", "Services section title"],
      ["services_description", "Services section description"],
      ["designs_title", "Featured designs title"],
      ["designs_description", "Featured designs description"],
      ["about_title", "About section title"],
      ["about_description", "About section description"],
      ["contact_title", "Contact section title"],
      ["contact_description", "Contact section description"],
    ];

    return (
      <div className="bh-admin-homepage-editor">
        <div className="bh-admin-panel-heading">
          <div>
            <h3>Homepage content</h3>
            <p>
              Change the text displayed on your public BH COLLECTIONS
              homepage.
            </p>
          </div>
        </div>

        <div className="bh-admin-form-grid">
          {fields.map(([name, label]) => {
            const isLong = name.includes("description");

            return (
              <label className="bh-admin-field" key={name}>
                <span>{label}</span>

                {isLong ? (
                  <textarea
                    rows={3}
                    value={homepage[name] || ""}
                    onChange={(event) =>
                      updateHomepageField(name, event.target.value)
                    }
                  />
                ) : (
                  <input
                    type="text"
                    value={homepage[name] || ""}
                    onChange={(event) =>
                      updateHomepageField(name, event.target.value)
                    }
                  />
                )}
              </label>
            );
          })}
        </div>

        <div className="bh-admin-homepage-images">
          <div className="bh-admin-panel-heading">
            <div>
              <h3>Homepage images</h3>
              <p>
                Upload or replace the background image for each homepage
                section. Images are stored in your design-images bucket.
              </p>
            </div>
          </div>

          <div className="bh-admin-homepage-image-grid">
            {HOMEPAGE_IMAGE_FIELDS.map((field) => {
              const savedUrl = getPublicImageUrl(homepage[field.name]);
              const previewUrl = homepageImagePreviews[field.name];
              const isRemoved = removeHomepageImages.includes(field.name);
              const visibleUrl = previewUrl || (isRemoved ? "" : savedUrl);

              return (
                <div
                  className="bh-admin-homepage-image-card"
                  key={field.name}
                >
                  <h4>{field.label}</h4>

                  {visibleUrl ? (
                    <button
                      type="button"
                      className="bh-admin-homepage-image-preview"
                      onClick={() => setPreviewImage(visibleUrl)}
                    >
                      <img src={visibleUrl} alt={field.label} />
                      <span>Preview image</span>
                    </button>
                  ) : (
                    <div className="bh-admin-homepage-image-empty">
                      No image selected
                    </div>
                  )}

                  <label className="bh-admin-field">
                    <span>Choose replacement image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        handleHomepageImage(
                          field.name,
                          event.target.files?.[0] || null
                        );
                        event.target.value = "";
                      }}
                    />
                  </label>

                  {visibleUrl && (
                    <button
                      type="button"
                      className="bh-admin-small-btn bh-admin-danger-btn"
                      onClick={() => removeHomepageImage(field.name)}
                    >
                      Remove image
                    </button>
                  )}

                  {isRemoved && (
                    <div className="bh-admin-image-remove-note">
                      <span>Image will be removed when you save.</span>
                      <button
                        type="button"
                        className="bh-admin-link-btn"
                        onClick={() => undoRemoveHomepageImage(field.name)}
                      >
                        Undo
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- BRANDING EDITOR ----------------

  function handleBrandingImage(name, file) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setNotice("Please choose a valid image file.");
      return;
    }

    const previewUrl = URL.createObjectURL(file);

    setBrandingImageFiles((previous) => ({
      ...previous,
      [name]: file,
    }));

    setBrandingImagePreviews((previous) => ({
      ...previous,
      [name]: previewUrl,
    }));

    setRemoveBrandingImages((previous) =>
      previous.filter((item) => item !== name)
    );
  }

  function restoreBrandingDefault(name) {
    setBranding((previous) => ({
      ...previous,
      [name]: "",
    }));

    setBrandingImageFiles((previous) => {
      const next = { ...previous };
      delete next[name];
      return next;
    });

    setBrandingImagePreviews((previous) => {
      const next = { ...previous };
      delete next[name];
      return next;
    });

    setRemoveBrandingImages((previous) =>
      previous.includes(name) ? previous : [...previous, name]
    );
  }

  function undoRestoreBranding(name) {
    setRemoveBrandingImages((previous) =>
      previous.filter((item) => item !== name)
    );
  }

  function renderBrandingEditor() {
    return (
      <div className="bh-admin-homepage-editor bh-admin-branding-editor">
        <div className="bh-admin-panel-heading">
          <div>
            <h3>Website branding</h3>
            <p>
              Manage the website logo and dashboard backgrounds from this
              admin panel. Your changes are saved to website settings.
            </p>
          </div>
        </div>

        <div className="bh-admin-homepage-image-grid">
          {BRANDING_IMAGE_FIELDS.map((field) => {
            const savedUrl = getPublicImageUrl(branding[field.name]);
            const previewUrl = brandingImagePreviews[field.name];
            const isRemoved = removeBrandingImages.includes(field.name);
            const visibleUrl = previewUrl || (isRemoved ? "" : savedUrl);
            const isLogo = field.type === "logo";

            return (
              <div
                className="bh-admin-homepage-image-card"
                key={field.name}
              >
                <h4>{field.label}</h4>
                <p>{field.description}</p>

                {visibleUrl ? (
                  <button
                    type="button"
                    className="bh-admin-homepage-image-preview"
                    onClick={() => setPreviewImage(visibleUrl)}
                    style={
                      isLogo
                        ? { minHeight: 150, background: "#fff" }
                        : { minHeight: 180 }
                    }
                  >
                    <img
                      src={visibleUrl}
                      alt={field.label}
                      style={
                        isLogo
                          ? {
                              width: "100%",
                              height: 130,
                              objectFit: "contain",
                            }
                          : {
                              width: "100%",
                              height: 180,
                              objectFit: "cover",
                            }
                      }
                    />
                    <span>Preview image</span>
                  </button>
                ) : (
                  <div
                    className="bh-admin-homepage-image-empty"
                    style={{
                      minHeight: isLogo ? 150 : 180,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {isLogo
                      ? "BH COLLECTIONS logo will appear here"
                      : "Default dashboard background"}
                  </div>
                )}

                <label className="bh-admin-field">
                  <span>
                    {isLogo ? "Upload logo" : "Choose background image"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      handleBrandingImage(
                        field.name,
                        event.target.files?.[0] || null
                      );
                      event.target.value = "";
                    }}
                  />
                </label>

                {visibleUrl && (
                  <button
                    type="button"
                    className="bh-admin-small-btn bh-admin-danger-btn"
                    onClick={() => restoreBrandingDefault(field.name)}
                  >
                    Restore default
                  </button>
                )}

                {isRemoved && (
                  <div className="bh-admin-image-remove-note">
                    <span>
                      Default appearance will be restored when you save.
                    </span>
                    <button
                      type="button"
                      className="bh-admin-link-btn"
                      onClick={() => undoRestoreBranding(field.name)}
                    >
                      Undo
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="bh-admin-muted">
          The logo and background changes are stored in your existing
          website_settings record. Other website pages must read these saved
          branding settings to display the new images.
        </p>
      </div>
    );
  }

  // ---------------- WEBSITE SETTINGS ----------------

  function renderSettings() {
    return (
      <form className="bh-admin-settings-form" onSubmit={saveSettings}>
        <div className="bh-admin-setting-card">
          <div>
            <h3>Gallery login requirement</h3>
            <p>
              Require customers to sign in before opening the design gallery.
            </p>
          </div>

          <input
            type="checkbox"
            checked={Boolean(settings.require_login_for_gallery)}
            onChange={(event) =>
              setSettings((previous) => ({
                ...previous,
                require_login_for_gallery: event.target.checked,
              }))
            }
          />
        </div>

        <div className="bh-admin-setting-card">
          <div>
            <h3>Customer design uploads</h3>
            <p>Allow customers to submit their own design images.</p>
          </div>

          <input
            type="checkbox"
            checked={Boolean(settings.allow_customer_design_uploads)}
            onChange={(event) =>
              setSettings((previous) => ({
                ...previous,
                allow_customer_design_uploads: event.target.checked,
              }))
            }
          />
        </div>

        <div className="bh-admin-setting-card">
          <div>
            <h3>Quality issue option</h3>
            <p>Allow customers to report a quality issue.</p>
          </div>

          <input
            type="checkbox"
            checked={Boolean(settings.enable_quality_issue_option)}
            onChange={(event) =>
              setSettings((previous) => ({
                ...previous,
                enable_quality_issue_option: event.target.checked,
              }))
            }
          />
        </div>

        <div className="bh-admin-setting-card bh-admin-setting-number">
          <div>
            <h3>WhatsApp messages per order</h3>
            <p>Default maximum messages allowed for each order.</p>
          </div>

          <input
            type="number"
            min="0"
            max="100"
            value={settings.whatsapp_messages_per_order_default ?? 5}
            onChange={(event) =>
              setSettings((previous) => ({
                ...previous,
                whatsapp_messages_per_order_default: Number(
                  event.target.value
                ),
              }))
            }
          />
        </div>

        <div className="bh-admin-setting-card">
          <div>
            <h3>Urgent charges by service</h3>
            <p>
              Set a separate extra charge for urgent orders for each service.
              Enter ₹0 if you do not want an urgent extra charge for that
              service.
            </p>
          </div>
        </div>

        <div className="bh-admin-overview-panel">
          <div className="bh-admin-panel-heading">
            <div>
              <h3>Service-wise urgent pricing</h3>
              <p>Default urgent charge is ₹300 for each service.</p>
            </div>
          </div>

          {!services.length ? (
            <p className="bh-admin-muted">
              Add services before configuring urgent charges.
            </p>
          ) : (
            <div className="bh-admin-form-grid">
              {services.map((service) => (
                <label className="bh-admin-field" key={service.id}>
                  <span>
                    {service.name}
                    {!service.is_active ? " (Inactive)" : ""}
                  </span>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      settings.urgent_charges_by_service?.[service.id] ??
                      DEFAULT_URGENT_CHARGE
                    }
                    onChange={(event) =>
                      setSettings((previous) => ({
                        ...previous,
                        urgent_charges_by_service: {
                          ...(previous.urgent_charges_by_service || {}),
                          [service.id]: event.target.value,
                        },
                      }))
                    }
                  />

                  <small>Enter 0 to disable the urgent extra charge.</small>
                </label>
              ))}
            </div>
          )}
        </div>

        {renderBrandingEditor()}
        {renderHomepageEditor()}

        <button
          className="bh-admin-primary-btn"
          type="submit"
          disabled={saving}
        >
          {saving ? "Saving..." : "Save all website settings"}
        </button>
      </form>
    );
  }

  // ---------------- OVERVIEW ----------------

  function renderOverview() {
    const recentActivity = data.admin_activity_logs || [];

    return (
      <>
        <div className="bh-admin-stats-grid">
          {stats.map((stat) => (
            <div className="bh-admin-stat-card" key={stat.label}>
              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
            </div>
          ))}
        </div>

        <div className="bh-admin-analytics-panel">
          <div className="bh-admin-panel-heading">
            <div>
              <h3>Business analytics</h3>
              <p>Based on records currently loaded from your database.</p>
            </div>

            <select
              value={analyticsRange}
              onChange={(event) => setAnalyticsRange(event.target.value)}
            >
              <option value="today">Today</option>
              <option value="week">Last 7 days</option>
              <option value="month">This month</option>
              <option value="year">This year</option>
              <option value="all">All loaded records</option>
            </select>
          </div>

          <div className="bh-admin-analytics-summary">
            <div>
              <span>Orders in period</span>
              <strong>{analytics.orders}</strong>
            </div>

            <div>
              <span>Verified payments in period</span>
              <strong>₹{analytics.revenue.toLocaleString("en-IN")}</strong>
            </div>

            <div>
              <span>Appointments in period</span>
              <strong>{analytics.appointments}</strong>
            </div>
          </div>

          <h4>Order status summary</h4>

          <div className="bh-admin-status-summary">
            {analytics.statusCounts.map((item) => (
              <div key={item.status}>
                <span>{formatLabel(item.status)}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="bh-admin-overview-panel">
          <div className="bh-admin-panel-heading">
            <div>
              <h3>Recent orders</h3>
              <p>Latest orders currently loaded from your database.</p>
            </div>

            <button
              type="button"
              className="bh-admin-small-btn"
              onClick={() => setActivePage("orders")}
            >
              View all orders
            </button>
          </div>

          {orders.length === 0 ? (
            <p className="bh-admin-muted">No orders found.</p>
          ) : (
            <div className="bh-admin-recent-list">
              {orders.slice(0, 5).map((order) => {
                const customer = customers.find(
                  (item) => item.id === order.customer_id
                );

                return (
                  <div className="bh-admin-recent-row" key={order.id}>
                    <div>
                      <strong>Order #{order.order_number}</strong>
                      <span>
                        {customer?.full_name || "Customer"} ·{" "}
                        {formatLabel(order.status)}
                      </span>
                    </div>

                    <span>{formatDate(order.created_at)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bh-admin-overview-panel">
          <div className="bh-admin-panel-heading">
            <div>
              <h3>Recent contact enquiries</h3>
              <p>Latest messages submitted through the homepage contact form.</p>
            </div>

            <button
              type="button"
              className="bh-admin-small-btn"
              onClick={() => setActivePage("contact_enquiries")}
            >
              View enquiries ({contactEnquiries.length})
            </button>
          </div>

          {contactEnquiries.slice(0, 5).map((enquiry) => (
            <div className="bh-admin-recent-row" key={enquiry.id}>
              <div>
                <strong>
                  {enquiry.name ||
                    enquiry.full_name ||
                    enquiry.customer_name ||
                    "Website visitor"}
                </strong>
                <span>
                  {enquiry.subject ||
                    enquiry.topic ||
                    enquiry.message ||
                    "Contact enquiry"}
                </span>
              </div>

              <span>
                {formatDate(
                  enquiry.created_at ||
                    enquiry.submitted_at ||
                    enquiry.created_on
                )}
              </span>
            </div>
          ))}

          {!contactEnquiries.length && (
            <p className="bh-admin-muted">No contact enquiries found.</p>
          )}
        </div>

        <div className="bh-admin-overview-panel">
          <div className="bh-admin-panel-heading">
            <div>
              <h3>Recent admin activity</h3>
              <p>Latest activity log records.</p>
            </div>

            <button
              type="button"
              className="bh-admin-small-btn"
              onClick={() => setActivePage("activity")}
            >
              View activity logs
            </button>
          </div>

          {recentActivity.slice(0, 5).map((activity) => (
            <div className="bh-admin-recent-row" key={activity.id}>
              <div>
                <strong>{displayValue(activity.action)}</strong>
                <span>{displayValue(activity.table_name)}</span>
              </div>

              <span>{formatDate(activity.created_at)}</span>
            </div>
          ))}

          {!recentActivity.length && (
            <p className="bh-admin-muted">No activity logs found.</p>
          )}
        </div>
      </>
    );
  }

  // ---------------- MAIN DASHBOARD ----------------

  const canCreate = Boolean(CREATE_FIELDS[activePage]);

  const pageTitle =
    activePage === "settings"
      ? "Website Settings"
      : activePage === "overview"
        ? "Dashboard Overview"
        : TITLES[activePage] || "Admin Dashboard";

  const adminBackgroundUrl = getPublicImageUrl(
    branding.admin_background_url
  );

  const hasPendingAdminBackgroundRemoval =
    removeBrandingImages.includes("admin_background_url");

  return (
    <div className="bh-admin-shell" data-theme={theme}>
      <aside
        className={`bh-admin-sidebar ${mobileMenuOpen ? "is-open" : ""}`}
      >
        <div className="bh-admin-brand">
          <div className="bh-admin-brand-mark">
            {branding.logo_url ? (
              <img
                src={getPublicImageUrl(branding.logo_url)}
                alt="BH COLLECTIONS logo"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                  borderRadius: "inherit",
                }}
              />
            ) : (
              "BH"
            )}
          </div>
          <div>
            <strong>BH COLLECTIONS</strong>
            <span>Admin Panel</span>
          </div>
        </div>

        <nav className="bh-admin-nav">
          {MENU.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`bh-admin-nav-item ${
                activePage === item.id ? "active" : ""
              }`}
              onClick={() => {
                setActivePage(item.id);
                setMobileMenuOpen(false);
                setNotice("");
                setSectionSearch("");
                setSectionStatus("all");
                setSectionDateFrom("");
                setSectionDateTo("");
              }}
            >
              <span className="bh-admin-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="bh-admin-logout-btn"
          onClick={onLogout}
        >
          ⇥ Sign out
        </button>
      </aside>

      {mobileMenuOpen && (
        <button
          type="button"
          className="bh-admin-mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <main
        className="bh-admin-main"
        style={
          adminBackgroundUrl && !hasPendingAdminBackgroundRemoval
            ? {
                backgroundImage: `linear-gradient(rgba(255,255,255,0.78), rgba(255,255,255,0.78)), url("${adminBackgroundUrl}")`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                backgroundAttachment: "fixed",
                backgroundRepeat: "no-repeat",
              }
            : undefined
        }
      >
        <header className="bh-admin-topbar">
          <button
            type="button"
            className="bh-admin-menu-toggle"
            onClick={() => setMobileMenuOpen((previous) => !previous)}
            aria-label="Toggle navigation"
          >
            ☰
          </button>

          <div>
            <span className="bh-admin-topbar-label">
              BH COLLECTIONS / ADMIN
            </span>
            <h1>{pageTitle}</h1>
          </div>

          <div className="bh-admin-topbar-actions">
            <button
              type="button"
              className="bh-admin-theme-btn"
              onClick={() =>
                setTheme((previous) =>
                  previous === "dark" ? "light" : "dark"
                )
              }
              title="Change dashboard theme"
            >
              {theme === "dark" ? "☀ Light" : "☾ Dark"}
            </button>

            <div className="bh-admin-user">
              <span className="bh-admin-avatar">
                {String(adminName).trim().charAt(0).toUpperCase() || "A"}
              </span>
              <span>{adminName}</span>
            </div>
          </div>
        </header>

        <section className="bh-admin-content">
          <div className="bh-admin-content-heading">
            <div>
              <h2>{pageTitle}</h2>
              <p>Manage your tailoring and embroidery business.</p>
            </div>

            <div className="bh-admin-heading-actions">
              <button
                type="button"
                className="bh-admin-secondary-btn"
                onClick={() => loadData()}
                disabled={loading}
              >
                ↻ Refresh
              </button>

              {canCreate && (
                <button
                  type="button"
                  className="bh-admin-primary-btn"
                  onClick={() => openForm(activePage)}
                >
                  + Add new
                </button>
              )}
            </div>
          </div>

          {pageError && (
            <div className="bh-admin-alert bh-admin-alert-error">
              {pageError}
            </div>
          )}

          {notice && <div className="bh-admin-alert">{notice}</div>}

          {loading ? (
            <div className="bh-admin-loading">Loading admin data...</div>
          ) : activePage === "overview" ? (
            renderOverview()
          ) : activePage === "settings" ? (
            renderSettings()
          ) : activePage === "orders" ? (
            <>
              {renderOrderFilters()}
              {renderTable()}
            </>
          ) : activePage === "designs" ? (
            renderDesignGallery()
          ) : activePage === "notifications" ? (
            renderNotifications()
          ) : activePage === "contact_enquiries" ? (
            <>
              {renderSectionFilters()}
              {renderContactEnquiries()}
            </>
          ) : (
            <>
              {activePage !== "activity" && renderSectionFilters()}
              {renderTable()}
            </>
          )}
        </section>
      </main>

      {/* Generic record form */}
      {modal && !modal.type && (
        <div className="bh-admin-modal-backdrop" role="presentation">
          <div className="bh-admin-modal" role="dialog" aria-modal="true">
            <div className="bh-admin-modal-header">
              <div>
                <h2>
                  {modal.record ? "Edit" : "Add"} {formatLabel(modal.table)}
                </h2>
                <p>Enter the details below and save your changes.</p>
              </div>

              <button
                type="button"
                className="bh-admin-modal-close"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveRecord}>
              <div className="bh-admin-form-grid">
                {(modal.record
                  ? FIELDS[modal.table]
                  : CREATE_FIELDS[modal.table]
                ).map(renderField)}
              </div>

              {modal.table === "services" && (
                <div className="bh-admin-service-image-editor">
                  <label className="bh-admin-field">
                    <span>Service cover image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        setServiceImageFile(
                          event.target.files?.[0] || null
                        );
                        setRemoveServiceImage(false);
                        event.target.value = "";
                      }}
                    />
                  </label>

                  {serviceImageFile && (
                    <div className="bh-admin-image-preview">
                      <img
                        src={URL.createObjectURL(serviceImageFile)}
                        alt="New service cover preview"
                      />
                      <span>{serviceImageFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setServiceImageFile(null)}
                      >
                        Remove selected image
                      </button>
                    </div>
                  )}

                  {!serviceImageFile &&
                    modal.record?.cover_image_url &&
                    !removeServiceImage && (
                      <div className="bh-admin-image-preview">
                        <button
                          type="button"
                          className="bh-admin-preview-image-button"
                          onClick={() =>
                            setPreviewImage(
                              getPublicImageUrl(
                                modal.record.cover_image_url
                              )
                            )
                          }
                        >
                          <img
                            src={getPublicImageUrl(
                              modal.record.cover_image_url
                            )}
                            alt="Current service cover"
                          />
                        </button>

                        <span>Current service image</span>

                        <button
                          type="button"
                          onClick={() => setRemoveServiceImage(true)}
                        >
                          Remove image from service
                        </button>
                      </div>
                    )}

                  {removeServiceImage && (
                    <p className="bh-admin-muted">
                      The current image will be removed from this service
                      when you save. The stored file will not be deleted.
                      <button
                        type="button"
                        className="bh-admin-link-btn"
                        onClick={() => setRemoveServiceImage(false)}
                      >
                        Undo
                      </button>
                    </p>
                  )}

                  <p className="bh-admin-muted">
                    Uploading a new image replaces the service's current
                    cover image. The old stored file is not automatically
                    deleted.
                  </p>
                </div>
              )}

              <div className="bh-admin-modal-actions">
                <button
                  type="button"
                  className="bh-admin-secondary-btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="bh-admin-primary-btn"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal?.type === "design" && renderDesignModal()}

      {selectedCustomer && renderCustomerModal()}

      {/* Full-size image preview */}
      {previewImage && (
        <div
          className="bh-admin-image-lightbox"
          onClick={() => setPreviewImage(null)}
        >
          <button
            type="button"
            className="bh-admin-image-lightbox-close"
            onClick={() => setPreviewImage(null)}
            aria-label="Close image preview"
          >
            ×
          </button>

          <img
            src={previewImage}
            alt="Full-size preview"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;