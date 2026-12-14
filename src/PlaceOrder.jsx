
import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";

const DEFAULT_URGENT_CHARGE = 300;

const MEASUREMENT_FIELDS = [
  { name: "Bust", label: "Bust", placeholder: "e.g. 36" },
  { name: "Waist", label: "Waist", placeholder: "e.g. 30" },
  { name: "Shoulder", label: "Shoulder", placeholder: "e.g. 14" },
  { name: "Blouse Length", label: "Blouse Length", placeholder: "e.g. 14" },
  { name: "Armhole", label: "Armhole", placeholder: "e.g. 16" },
  { name: "Sleeve Length", label: "Sleeve Length", placeholder: "e.g. 10" },
  { name: "Front Neck Depth", label: "Front Neck Depth", placeholder: "e.g. 6" },
  { name: "Back Neck Depth", label: "Back Neck Depth", placeholder: "e.g. 8" },
];

const HANDOVER_METHODS = [
  "Visit shop",
  "Home pickup/drop-off",
  "Post / Courier",
];

function getMinimumDateTime(hours, strictlyGreater = false) {
  const minimum = new Date(Date.now() + hours * 60 * 60 * 1000);

  if (
    strictlyGreater ||
    minimum.getSeconds() > 0 ||
    minimum.getMilliseconds() > 0
  ) {
    minimum.setMinutes(minimum.getMinutes() + 1);
  }

  minimum.setSeconds(0, 0);

  const year = minimum.getFullYear();
  const month = String(minimum.getMonth() + 1).padStart(2, "0");
  const day = String(minimum.getDate()).padStart(2, "0");
  const hour = String(minimum.getHours()).padStart(2, "0");
  const minute = String(minimum.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hour}:${minute}`;
}

const emptyItem = () => ({
  service_id: "",
  design_id: "",
  quantity: 1,
  item_instructions: "",
  design_search: "",
  design_category_filter: "",
  design_min_price: "",
  design_max_price: "",
  design_sort: "newest",
  measurement_mode: "",
  measurement_profile: "",
  new_profile_name: "Blouse",
  measurement_values: {},
});

function getPublicImageUrl(imagePath) {
  if (!imagePath || typeof imagePath !== "string") return "";

  const value = imagePath.trim();

  if (/^(https?:\/\/|data:|blob:)/i.test(value)) return value;

  return supabase.storage
    .from("design-images")
    .getPublicUrl(value.replace(/^\/+/, "")).data.publicUrl;
}

function getDesignImages(design) {
  if (!design) return [];

  const images = [
    ...(Array.isArray(design.image_urls) ? design.image_urls : []),
    design.image_url,
  ];

  return [...new Set(images.filter(Boolean))]
    .map(getPublicImageUrl)
    .filter(Boolean);
}

function getNumericMeasurement(value) {
  if (value === null || value === undefined || value === "") return NaN;

  const match = String(value).match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : NaN;
}

function formatPrice(price) {
  if (price === null || price === undefined || price === "") {
    return "Price to be confirmed";
  }

  const amount = Number(price);

  if (!Number.isFinite(amount) || amount < 0) {
    return "Price to be confirmed";
  }

  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function requiresBlouseMeasurements(service) {
  if (!service?.name) return false;

  const name = service.name.toLowerCase();

  return name.includes("blouse") || name.includes("alteration");
}

function groupMeasurementProfiles(rows) {
  const profiles = {};

  (rows || []).forEach((row) => {
    const profileName = row.profile_name || "My Measurements";

    if (!profiles[profileName]) {
      profiles[profileName] = {
        name: profileName,
        values: {},
      };
    }

    profiles[profileName].values[row.measurement_name] =
      row.measurement_value;
  });

  return Object.values(profiles);
}

function getMeasurementSnapshot(item, service) {
  if (!requiresBlouseMeasurements(service)) return "";

  if (item.measurement_mode === "none") {
    return "Measurements: Not required for this item.";
  }

  const values = MEASUREMENT_FIELDS.map((field) => {
    const value = getNumericMeasurement(
      item.measurement_values[field.name]
    );

    return Number.isFinite(value)
      ? `${field.label}: ${value} inches`
      : null;
  }).filter(Boolean);

  const profileName =
    item.measurement_mode === "saved"
      ? item.measurement_profile
      : item.new_profile_name;

  return [
    `Measurement profile: ${profileName || "New measurements"}`,
    ...values,
  ].join("\n");
}

function getDesignPrice(design) {
  if (!design || design.price === null || design.price === undefined) {
    return null;
  }

  const price = Number(design.price);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

// Reads a valid service-specific urgent charge.
// Missing, invalid or negative values use the default ₹300.
// An explicitly configured zero is preserved.
function getServiceUrgentCharge(serviceId, urgentChargesByService) {
  if (!serviceId) return DEFAULT_URGENT_CHARGE;

  const configuredCharge = urgentChargesByService?.[serviceId];

  if (
    configuredCharge === null ||
    configuredCharge === undefined ||
    configuredCharge === ""
  ) {
    return DEFAULT_URGENT_CHARGE;
  }

  const amount = Number(configuredCharge);

  if (!Number.isFinite(amount) || amount < 0) {
    return DEFAULT_URGENT_CHARGE;
  }

  return amount;
}

export default function PlaceOrder({ onBack, onOrderCreated }) {
  const [services, setServices] = useState([]);
  const [designs, setDesigns] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [measurementProfiles, setMeasurementProfiles] = useState([]);
  const [urgentChargesByService, setUrgentChargesByService] = useState({});
  const [previewImage, setPreviewImage] = useState("");

  const [items, setItems] = useState([emptyItem()]);
  const [priority, setPriority] = useState("normal");
  const [requestedDateTime, setRequestedDateTime] = useState("");
  const [handoverMethod, setHandoverMethod] = useState("");
  const [deliveryAddressId, setDeliveryAddressId] = useState("");
  const [customerInstructions, setCustomerInstructions] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const minimumDateTime =
    priority === "urgent"
      ? getMinimumDateTime(24, true)
      : getMinimumDateTime(50);

  // Calculate the service-specific urgent charge for every order item.
  // The database must independently calculate and save the actual charge.
  const priceSummary = useMemo(() => {
    let total = 0;
    let urgentCharge = 0;
    let hasUnpricedDesign = false;

    const rows = items.map((item) => {
      const service = services.find((s) => s.id === item.service_id);
      const design = designs.find((d) => d.id === item.design_id);
      const unitPrice = getDesignPrice(design);
      const quantity = Math.max(1, Number(item.quantity) || 1);

      if (design && unitPrice === null) {
        hasUnpricedDesign = true;
      }

      const lineTotal =
        unitPrice === null ? null : unitPrice * quantity;

      if (lineTotal !== null) {
        total += lineTotal;
      }

      const serviceUrgentCharge =
        priority === "urgent"
          ? getServiceUrgentCharge(
              item.service_id,
              urgentChargesByService
            )
          : 0;

      urgentCharge += serviceUrgentCharge;

      return {
        serviceName: service?.name || "Service not selected",
        designName: design?.title || "No design selected",
        quantity,
        unitPrice,
        lineTotal,
        serviceUrgentCharge,
      };
    });

    const grandTotal = total + urgentCharge;

    return {
      rows,
      total,
      urgentCharge,
      grandTotal,
      hasUnpricedDesign,
    };
  }, [
    items,
    services,
    designs,
    priority,
    urgentChargesByService,
  ]);

  // Show the configured urgent charge for the selected services.
  const urgentChargeDescription = useMemo(() => {
    const selectedServices = items
      .map((item) => services.find((service) => service.id === item.service_id))
      .filter(Boolean);

    if (!selectedServices.length) {
      return `Urgent charges are service-specific. The default is ${formatPrice(
        DEFAULT_URGENT_CHARGE
      )} when no service-specific amount is configured.`;
    }

    return selectedServices.map((service) => {
      const charge = getServiceUrgentCharge(
        service.id,
        urgentChargesByService
      );

      return `${service.name}: ${formatPrice(charge)}`;
    }).join(" | ");
  }, [items, services, urgentChargesByService]);

  useEffect(() => {
    fetchOptions();
  }, []);

  async function fetchOptions() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please log in before placing an order.");

      const [
        serviceResult,
        designResult,
        addressResult,
        measurementResult,
        settingsResult,
      ] = await Promise.all([
        supabase
          .from("services")
          .select("id, name, description")
          .eq("is_active", true)
          .order("display_order", { ascending: true }),

        supabase
          .from("designs")
          .select(
            "id, title, description, image_url, image_urls, service_id, category, price, created_at"
          )
          .eq("is_active", true)
          .order("created_at", { ascending: false }),

        supabase
          .from("customer_addresses")
          .select(
            "id, address_type, full_address, city, state, postal_code, is_default"
          )
          .eq("customer_id", user.id)
          .order("is_default", { ascending: false })
          .order("created_at", { ascending: false }),

        supabase
          .from("customer_measurements")
          .select(
            "id, customer_id, profile_name, measurement_name, measurement_value, notes"
          )
          .eq("customer_id", user.id)
          .order("profile_name", { ascending: true })
          .order("measurement_name", { ascending: true }),

        supabase
          .from("website_settings")
          .select("settings")
          .eq("singleton_id", 1)
          .maybeSingle(),
      ]);

      if (serviceResult.error) throw serviceResult.error;
      if (designResult.error) throw designResult.error;
      if (addressResult.error) throw addressResult.error;
      if (measurementResult.error) throw measurementResult.error;
      if (settingsResult.error) throw settingsResult.error;

      setServices(serviceResult.data || []);
      setDesigns(designResult.data || []);
      setAddresses(addressResult.data || []);

      setMeasurementProfiles(
        groupMeasurementProfiles(measurementResult.data || [])
      );

      // Load the urgent charges configured by the administrator.
      // The expected setting key is urgent_charges_by_service.
      const savedSettings = settingsResult.data?.settings || {};
      const savedUrgentCharges =
        savedSettings.urgent_charges_by_service || {};

      setUrgentChargesByService(
        savedUrgentCharges &&
        typeof savedUrgentCharges === "object" &&
        !Array.isArray(savedUrgentCharges)
          ? savedUrgentCharges
          : {}
      );

      const defaultAddress = (addressResult.data || []).find(
        (address) => address.is_default
      );

      if (defaultAddress) {
        setDeliveryAddressId(defaultAddress.id);
      }
    } catch (err) {
      console.error("Order options loading error:", err);
      setError(err.message || "Unable to load order options.");
    } finally {
      setLoading(false);
    }
  }

  function updateItem(index, field, value) {
    setItems((current) =>
      current.map((item, i) => {
        if (i !== index) return item;

        if (field === "service_id") {
          return {
            ...item,
            service_id: value,
            design_id: "",
            measurement_mode: "",
            measurement_profile: "",
            measurement_values: {},
          };
        }

        if (field === "measurement_mode") {
          return {
            ...item,
            measurement_mode: value,
            measurement_profile: "",
            measurement_values: {},
          };
        }

        return { ...item, [field]: value };
      })
    );
  }

  function updateMeasurement(index, field, value) {
    setItems((current) =>
      current.map((item, i) =>
        i === index
          ? {
              ...item,
              measurement_values: {
                ...item.measurement_values,
                [field]: value,
              },
            }
          : item
      )
    );
  }

  function selectMeasurementProfile(index, profileName) {
    const profile = measurementProfiles.find(
      (entry) => entry.name === profileName
    );

    setItems((current) =>
      current.map((item, i) =>
        i === index
          ? {
              ...item,
              measurement_profile: profileName,
              measurement_values: profile ? { ...profile.values } : {},
            }
          : item
      )
    );
  }

  function addItem() {
    setItems((current) => [...current, emptyItem()]);
  }

  function removeItem(index) {
    setItems((current) => current.filter((_, i) => i !== index));
  }

  function handlePriorityChange(value) {
    setPriority(value);
    setRequestedDateTime("");
    setError("");
  }

  function handleHandoverChange(value) {
    setHandoverMethod(value);
    setError("");

    if (value === "Visit shop") {
      setDeliveryAddressId("");
    } else {
      const defaultAddress = addresses.find((a) => a.is_default);
      setDeliveryAddressId(defaultAddress?.id || "");
    }
  }

  function formatAddress(address) {
    return [
      address.full_address,
      address.city,
      address.state,
      address.postal_code,
    ]
      .filter(Boolean)
      .join(", ");
  }

  function validateMeasurements() {
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      const service = services.find((s) => s.id === item.service_id);

      if (!requiresBlouseMeasurements(service)) continue;

      if (!item.measurement_mode) {
        return `Please choose a measurement option for Order Item ${index + 1}.`;
      }

      if (
        item.measurement_mode === "saved" &&
        !item.measurement_profile
      ) {
        return `Please select a saved measurement profile for Order Item ${index + 1}.`;
      }

      if (
        item.measurement_mode === "new" &&
        !item.new_profile_name.trim()
      ) {
        return `Please enter a name for the new measurement profile in Order Item ${index + 1}.`;
      }

      if (
        item.measurement_mode === "saved" ||
        item.measurement_mode === "new"
      ) {
        const missingFields = MEASUREMENT_FIELDS.filter(
          (field) =>
            !String(item.measurement_values[field.name] ?? "").trim()
        );

        if (missingFields.length) {
          return `Please complete ${missingFields
            .map((f) => f.label)
            .join(", ")} for Order Item ${index + 1}.`;
        }

        const invalidFields = MEASUREMENT_FIELDS.filter((field) => {
          const value = getNumericMeasurement(
            item.measurement_values[field.name]
          );

          return !Number.isFinite(value) || value <= 0;
        });

        if (invalidFields.length) {
          return `Please enter valid positive measurements for ${invalidFields
            .map((f) => f.label)
            .join(", ")} in Order Item ${index + 1}.`;
        }
      }
    }

    return "";
  }

  function validateCompletionTime() {
    if (!requestedDateTime) {
      return "Please select your requested completion date and time.";
    }

    const selectedTime = new Date(requestedDateTime).getTime();

    const hoursRemaining =
      (selectedTime - Date.now()) / (60 * 60 * 1000);

    if (!Number.isFinite(selectedTime)) {
      return "Please select a valid completion date and time.";
    }

    if (priority === "normal" && hoursRemaining < 50) {
      return "Normal orders must be placed at least 50 hours before the requested completion time.";
    }

    if (priority === "urgent" && hoursRemaining <= 24) {
      return "Urgent orders must be placed more than 24 hours before the requested completion time.";
    }

    return "";
  }

  async function saveNewMeasurementProfiles(userId) {
    const newRows = [];

    items.forEach((item) => {
      if (item.measurement_mode !== "new") return;

      const profileName = item.new_profile_name.trim();

      MEASUREMENT_FIELDS.forEach((field) => {
        const value = getNumericMeasurement(
          item.measurement_values[field.name]
        );

        newRows.push({
          customer_id: userId,
          profile_name: profileName,
          measurement_name: field.name,
          measurement_value: String(value),
          notes: "Saved while placing an order.",
        });
      });
    });

    if (!newRows.length) return;

    const { error: saveError } = await supabase
      .from("customer_measurements")
      .insert(newRows);

    if (saveError) throw saveError;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!items.length) {
      setError("Please add at least one service.");
      return;
    }

    if (items.some((item) => !item.service_id)) {
      setError("Please select a service for every order item.");
      return;
    }

    if (
      items.some(
        (item) =>
          !Number.isInteger(Number(item.quantity)) ||
          Number(item.quantity) < 1
      )
    ) {
      setError("Each item must have a quantity of at least 1.");
      return;
    }

    const missingDesign = items.findIndex((item) => !item.design_id);

    if (missingDesign !== -1) {
      const item = items[missingDesign];
      const availableDesigns = designs.filter(
        (design) => design.service_id === item.service_id
      );

      setError(
        availableDesigns.length === 0
          ? `No active designs are available for Order Item ${missingDesign + 1}. Please contact the shop before placing this order.`
          : `Please select a design for Order Item ${missingDesign + 1}. Design selection is mandatory.`
      );
      return;
    }

    const invalidDesign = items.some((item) => {
      return !designs.some(
        (design) =>
          design.id === item.design_id &&
          design.service_id === item.service_id
      );
    });

    if (invalidDesign) {
      setError("Please select a valid design that belongs to the chosen service.");
      return;
    }

    const measurementError = validateMeasurements();

    if (measurementError) {
      setError(measurementError);
      return;
    }

    const timeError = validateCompletionTime();

    if (timeError) {
      setError(timeError);
      return;
    }

    if (!handoverMethod) {
      setError("Please select a handover method.");
      return;
    }

    if (
      ["Home pickup/drop-off", "Post / Courier"].includes(handoverMethod) &&
      !deliveryAddressId
    ) {
      setError("Please select a saved delivery address.");
      return;
    }

    setSubmitting(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) {
        throw new Error("Please log in before placing an order.");
      }

      const finalTimeError = validateCompletionTime();

      if (finalTimeError) {
        throw new Error(finalTimeError);
      }

      // Refresh settings immediately before submission so the displayed
      // estimate is less likely to use an outdated admin charge.
      const { data: latestSettingsRow, error: latestSettingsError } =
        await supabase
          .from("website_settings")
          .select("settings")
          .eq("singleton_id", 1)
          .maybeSingle();

      if (latestSettingsError) throw latestSettingsError;

      const latestCharges =
        latestSettingsRow?.settings?.urgent_charges_by_service || {};

      if (
        latestCharges &&
        typeof latestCharges === "object" &&
        !Array.isArray(latestCharges)
      ) {
        setUrgentChargesByService(latestCharges);
      }

      await saveNewMeasurementProfiles(user.id);

      const orderItems = items.map((item) => {
        const service = services.find((s) => s.id === item.service_id);
        const design = designs.find((d) => d.id === item.design_id);
        const unitPrice = getDesignPrice(design);
        const quantity = Number(item.quantity);

        const measurementSnapshot = getMeasurementSnapshot(item, service);

        const combinedInstructions = [
          item.item_instructions.trim(),
          measurementSnapshot,
        ]
          .filter(Boolean)
          .join("\n\n");

        return {
          service_id: item.service_id,
          design_id: item.design_id || null,
          quantity,
          item_instructions: combinedInstructions || null,

          // Informational values only.
          // The database independently calculates and saves the prices.
          unit_price: unitPrice,
          line_total:
            unitPrice === null ? null : unitPrice * quantity,
        };
      });

      const completionDate = requestedDateTime.slice(0, 10);

      const completionTimestamp = new Date(
        requestedDateTime
      ).toISOString();

      const { data, error: orderError } = await supabase.rpc(
        "create_customer_order",
        {
          p_requested_completion_date: completionDate,
          p_requested_completion_at: completionTimestamp,
          p_priority: priority,
          p_handover_method: handoverMethod,
          p_customer_instructions:
            customerInstructions.trim() || null,
          p_items: orderItems,
          p_delivery_address_id:
            handoverMethod === "Visit shop"
              ? null
              : deliveryAddressId,
        }
      );

      if (orderError) throw orderError;

      const createdOrder = Array.isArray(data) ? data[0] : data;

      if (!createdOrder?.order_id) {
        throw new Error(
          "The order response was incomplete. Please contact the shop administrator before trying again."
        );
      }

      setSuccess(
        `Your ${priority} order #${createdOrder.order_number} has been submitted successfully!`
      );

      setItems([emptyItem()]);
      setPriority("normal");
      setRequestedDateTime("");
      setHandoverMethod("");
      setDeliveryAddressId("");
      setCustomerInstructions("");

      await fetchOptions();

      if (onOrderCreated) {
        await onOrderCreated();
      }
    } catch (err) {
      console.error("Order submission error:", err);

      setError(
        err.message || "Unable to submit your order. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="dashboard-content place-order-page">
        <h2>Place New Order</h2>
        <p>Loading services, designs, measurements, addresses and urgent charges...</p>
      </div>
    );
  }

  const requiresAddress = [
    "Home pickup/drop-off",
    "Post / Courier",
  ].includes(handoverMethod);

  const selectedAddress = addresses.find(
    (address) => address.id === deliveryAddressId
  );

  return (
    <div className="dashboard-content place-order-page">
      <style>{`
        .place-order-page {
          color: var(--text-primary, inherit);
        }

        .place-order-page .place-order-service-option {
          background: transparent !important;
          color: inherit !important;
          border: 1px solid var(--border-color, currentColor);
          border-radius: 12px;
          min-height: 52px;
          padding: 12px 14px;
          text-align: left;
          cursor: pointer;
          transition: border-color .2s, background .2s;
        }

        .place-order-page .place-order-service-option:hover {
          border-color: var(--accent-color, #8b5cf6);
        }

        .place-order-page .place-order-service-option.selected {
          background: var(--selected-card-bg, rgba(139,92,246,.14)) !important;
          border: 2px solid var(--accent-color, #8b5cf6);
          color: inherit !important;
        }

        .place-order-page .place-order-service-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
          gap: 10px;
          margin: 10px 0 20px;
        }

        .place-order-page .place-order-field {
          background: var(--input-bg, transparent);
          color: var(--text-primary, inherit);
          border: 1px solid var(--border-color, #888);
          max-width: 100%;
        }

        .place-order-page .place-order-field option {
          background: var(--card-bg, #242124);
          color: var(--text-primary, inherit);
        }

        .place-order-page .place-order-price-summary {
          border: 1px solid var(--border-color, #888);
          border-radius: 12px;
          padding: 16px;
          margin: 18px 0;
        }

        .place-order-page .place-order-price-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto;
          gap: 12px;
          padding: 9px 0;
          border-bottom: 1px solid var(--border-color, rgba(128,128,128,.3));
          align-items: center;
        }

        .place-order-page .place-order-price-row:last-child {
          border-bottom: 0;
        }

        .place-order-page .place-order-design-card {
          background: var(--card-bg, transparent);
          color: var(--text-primary, inherit);
          border: 1px solid var(--border-color, #888);
          border-radius: 12px;
        }

        .place-order-page .place-order-design-select {
          color: inherit !important;
          background: transparent !important;
          border: 0;
          cursor: pointer;
        }

        .place-order-page .place-order-design-no-image {
          background: var(--muted-bg, rgba(128,128,128,.15));
          color: inherit;
          border-radius: 8px;
        }

        .place-order-page .place-order-design-price,
        .place-order-page .place-order-selected-design-price {
          color: var(--text-primary, inherit);
        }

        .place-order-page .place-order-helper {
          opacity: .8;
        }

        .place-order-page .place-order-address-preview {
          border: 1px solid var(--border-color, #888);
          border-radius: 10px;
          padding: 12px;
          margin-top: 10px;
        }

        .place-order-page .place-order-selected-mark {
          display: block;
          margin-top: 5px;
          color: var(--accent-color, #a78bfa);
          font-weight: 700;
          font-size: 12px;
        }

        @media (max-width: 600px) {
          .place-order-page .place-order-price-row {
            grid-template-columns: 1fr auto;
          }

          .place-order-page .place-order-price-row .price-quantity {
            grid-column: 1 / -1;
          }
        }
      `}</style>

      <div className="dashboard-page-header">
        <div>
          <h2>Place New Order</h2>
          <p>
            Select your tailoring services, designs and required measurements.
          </p>
        </div>

        <button
          type="button"
          className="place-order-back-button"
          onClick={onBack}
        >
          Back
        </button>
      </div>

      {error && (
        <div className="place-order-message place-order-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div
          className="place-order-message place-order-success"
          role="status"
        >
          {success}
        </div>
      )}

      {services.length === 0 ? (
        <p className="place-order-empty">
          No active services are currently available. Please contact the shop.
        </p>
      ) : (
        <form onSubmit={handleSubmit}>
          <section className="dashboard-card place-order-card">
            <h3>Choose Your Services</h3>

            {items.map((item, index) => {
              const availableDesigns = designs.filter(
                (design) =>
                  design.service_id === item.service_id &&
                  item.service_id !== ""
              );

              const designCategories = [
                ...new Set(
                  availableDesigns
                    .map((design) => String(design.category || "").trim())
                    .filter(Boolean)
                ),
              ].sort((a, b) => a.localeCompare(b));

              const normalizedDesignSearch = String(
                item.design_search || ""
              ).trim().toLowerCase();

              const minimumDesignPrice =
                item.design_min_price === "" ? null : Number(item.design_min_price);

              const maximumDesignPrice =
                item.design_max_price === "" ? null : Number(item.design_max_price);

              const filteredDesigns = availableDesigns
                .filter((design) => {
                  const searchableText = [
                    design.title,
                    design.description,
                    design.category,
                  ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();

                  if (
                    normalizedDesignSearch &&
                    !searchableText.includes(normalizedDesignSearch)
                  ) {
                    return false;
                  }

                  if (
                    item.design_category_filter &&
                    design.category !== item.design_category_filter
                  ) {
                    return false;
                  }

                  const price = getDesignPrice(design);

                  if (
                    minimumDesignPrice !== null &&
                    Number.isFinite(minimumDesignPrice)
                  ) {
                    if (price === null || price < minimumDesignPrice) return false;
                  }

                  if (
                    maximumDesignPrice !== null &&
                    Number.isFinite(maximumDesignPrice)
                  ) {
                    if (price === null || price > maximumDesignPrice) return false;
                  }

                  return true;
                })
                .sort((a, b) => {
                  if (item.design_sort === "price_low") {
                    return (
                      (getDesignPrice(a) ?? Number.POSITIVE_INFINITY) -
                      (getDesignPrice(b) ?? Number.POSITIVE_INFINITY)
                    );
                  }

                  if (item.design_sort === "price_high") {
                    return (
                      (getDesignPrice(b) ?? -1) -
                      (getDesignPrice(a) ?? -1)
                    );
                  }

                  if (item.design_sort === "name") {
                    return String(a.title || "").localeCompare(String(b.title || ""));
                  }

                  return new Date(b.created_at || 0) - new Date(a.created_at || 0);
                });

              const selectedDesign = availableDesigns.find(
                (design) => design.id === item.design_id
              );

              const selectedDesignImages = getDesignImages(selectedDesign);

              const selectedService = services.find(
                (service) => service.id === item.service_id
              );

              const needsMeasurements =
                requiresBlouseMeasurements(selectedService);

              const itemUrgentCharge =
                priority === "urgent"
                  ? getServiceUrgentCharge(
                      item.service_id,
                      urgentChargesByService
                    )
                  : 0;

              return (
                <div className="place-order-item" key={index}>
                  <h4>Order Item {index + 1}</h4>

                  <label className="place-order-label">
                    Choose a Service *
                  </label>

                  <div className="place-order-service-grid">
                    {services.map((service) => {
                      const isSelected = item.service_id === service.id;

                      return (
                        <button
                          key={service.id}
                          type="button"
                          className={`place-order-service-option ${
                            isSelected ? "selected" : ""
                          }`}
                          onClick={() =>
                            updateItem(index, "service_id", service.id)
                          }
                          aria-pressed={isSelected}
                        >
                          <span>{service.name}</span>

                          {isSelected && (
                            <span className="place-order-selected-mark">
                              ✓ Selected
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {item.service_id && (
                    <p className="place-order-helper">
                      {priority === "urgent"
                        ? `Urgent charge for ${selectedService?.name}: ${formatPrice(itemUrgentCharge)}`
                        : "No urgent charge applies to this normal-priority item."}
                    </p>
                  )}

                  {item.service_id && (
                    <>
                      <label className="place-order-label">
                        Choose a Design * (Required)
                      </label>

                      <p className="place-order-helper">
                        Select one design for this service before continuing. Design selection is mandatory.
                        Use the search and filters below to find a suitable design.
                      </p>

                      {availableDesigns.length === 0 ? (
                        <p className="place-order-address-warning" role="alert">
                          No active designs are currently available for this service.
                          You cannot submit this order until the shop adds a design
                          for this service. Please contact the shop.
                        </p>
                      ) : (
                        <>
                          <div
                            className="place-order-design-filters"
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                              gap: "10px",
                              margin: "14px 0",
                              padding: "12px",
                              border: "1px solid var(--border-color, #888)",
                              borderRadius: "12px",
                              background: "var(--card-background, transparent)",
                            }}
                          >
                            <div>
                              <label className="place-order-label" htmlFor={`design-search-${index}`}>
                                Search designs
                              </label>

                              <input
                                id={`design-search-${index}`}
                                className="place-order-field"
                                type="search"
                                placeholder="Search name, description, category..."
                                value={item.design_search || ""}
                                onChange={(e) => updateItem(index, "design_search", e.target.value)}
                              />
                            </div>

                            <div>
                              <label className="place-order-label" htmlFor={`design-category-${index}`}>
                                Category
                              </label>

                              <select
                                id={`design-category-${index}`}
                                className="place-order-field"
                                value={item.design_category_filter || ""}
                                onChange={(e) => updateItem(index, "design_category_filter", e.target.value)}
                              >
                                <option value="">All categories</option>
                                {designCategories.map((category) => (
                                  <option key={category} value={category}>
                                    {category}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="place-order-label" htmlFor={`design-min-price-${index}`}>
                                Minimum price (₹)
                              </label>

                              <input
                                id={`design-min-price-${index}`}
                                className="place-order-field"
                                type="number"
                                min="0"
                                step="1"
                                placeholder="No minimum"
                                value={item.design_min_price || ""}
                                onChange={(e) => updateItem(index, "design_min_price", e.target.value)}
                              />
                            </div>

                            <div>
                              <label className="place-order-label" htmlFor={`design-max-price-${index}`}>
                                Maximum price (₹)
                              </label>

                              <input
                                id={`design-max-price-${index}`}
                                className="place-order-field"
                                type="number"
                                min="0"
                                step="1"
                                placeholder="No maximum"
                                value={item.design_max_price || ""}
                                onChange={(e) => updateItem(index, "design_max_price", e.target.value)}
                              />
                            </div>

                            <div>
                              <label className="place-order-label" htmlFor={`design-sort-${index}`}>
                                Sort designs
                              </label>

                              <select
                                id={`design-sort-${index}`}
                                className="place-order-field"
                                value={item.design_sort || "newest"}
                                onChange={(e) => updateItem(index, "design_sort", e.target.value)}
                              >
                                <option value="newest">Newest first</option>
                                <option value="price_low">Price: low to high</option>
                                <option value="price_high">Price: high to low</option>
                                <option value="name">Name: A to Z</option>
                              </select>
                            </div>

                            <div style={{ display: "flex", alignItems: "end" }}>
                              <button
                                type="button"
                                className="place-order-back-button"
                                onClick={() => {
                                  updateItem(index, "design_search", "");
                                  updateItem(index, "design_category_filter", "");
                                  updateItem(index, "design_min_price", "");
                                  updateItem(index, "design_max_price", "");
                                  updateItem(index, "design_sort", "newest");
                                }}
                              >
                                Clear filters
                              </button>
                            </div>
                          </div>

                          <p className="place-order-helper" aria-live="polite">
                            Showing {filteredDesigns.length} of {availableDesigns.length} designs.
                          </p>

                          {filteredDesigns.length === 0 ? (
                            <p className="place-order-helper">
                              No designs match these search filters. Try changing the search or clearing the filters.
                            </p>
                          ) : (
                            <div
                              className="place-order-design-selection-grid"
                              style={{
                                display: "grid",
                                gridTemplateColumns:
                                  "repeat(auto-fill, minmax(135px, 175px))",
                                gap: "12px",
                                alignItems: "start",
                              }}
                            >
                              {filteredDesigns.map((design) => {
                                const images = getDesignImages(design);
                                const firstImage = images[0] || "";
                                const isSelected = item.design_id === design.id;

                                return (
                                  <div
                                    key={design.id}
                                    className={`place-order-design-card ${
                                      isSelected ? "selected" : ""
                                    }`}
                                    style={{
                                      width: "100%",
                                      maxWidth: "175px",
                                      minWidth: 0,
                                      overflow: "hidden",
                                    }}
                                  >
                                    <button
                                      type="button"
                                      className="place-order-design-select"
                                      onClick={() =>
                                        updateItem(index, "design_id", design.id)
                                      }
                                      aria-pressed={isSelected}
                                      style={{
                                        display: "block",
                                        width: "100%",
                                        padding: "8px",
                                        textAlign: "left",
                                      }}
                                    >
                                      {firstImage ? (
                                        <img
                                          src={firstImage}
                                          alt={design.title}
                                          loading="lazy"
                                          style={{
                                            display: "block",
                                            width: "100%",
                                            height: "125px",
                                            objectFit: "cover",
                                            borderRadius: "8px",
                                          }}
                                        />
                                      ) : (
                                        <div
                                          className="place-order-design-no-image"
                                          style={{
                                            width: "100%",
                                            height: "125px",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            fontSize: "12px",
                                          }}
                                        >
                                          No design image
                                        </div>
                                      )}

                                      <strong
                                        style={{
                                          display: "block",
                                          marginTop: "8px",
                                          fontSize: "13px",
                                        }}
                                      >
                                        {design.title}
                                      </strong>

                                      {design.category && (
                                        <span className="place-order-design-category">
                                          {design.category}
                                        </span>
                                      )}

                                      <span
                                        className="place-order-design-price"
                                        style={{
                                          display: "block",
                                          marginTop: "5px",
                                          fontSize: "13px",
                                          fontWeight: 700,
                                        }}
                                      >
                                        {formatPrice(design.price)}
                                      </span>

                                      {isSelected && (
                                        <span className="place-order-selected-mark">
                                          ✓ Selected
                                        </span>
                                      )}
                                    </button>

                                    {firstImage && (
                                      <button
                                        type="button"
                                        className="place-order-image-preview-link"
                                        onClick={() => setPreviewImage(firstImage)}
                                      >
                                        View image
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}

                      {selectedDesign && (
                        <div className="place-order-selected-design-details">
                          <h4>Selected Design: {selectedDesign.title}</h4>

                          <p className="place-order-selected-design-price">
                            Original Design Price:{" "}
                            <strong>
                              {formatPrice(selectedDesign.price)}
                            </strong>
                          </p>

                          {selectedDesign.description && (
                            <p className="place-order-helper">
                              {selectedDesign.description}
                            </p>
                          )}

                          {selectedDesignImages.length > 1 && (
                            <div className="place-order-design-gallery">
                              <h4>More Images of This Design</h4>

                              <div className="place-order-design-image-grid">
                                {selectedDesignImages.slice(1).map(
                                  (image, imageIndex) => (
                                    <button
                                      type="button"
                                      className="place-order-design-image-button"
                                      key={`${selectedDesign.id}-${imageIndex}`}
                                      onClick={() => setPreviewImage(image)}
                                    >
                                      <img
                                        src={image}
                                        alt={`${selectedDesign.title} image ${
                                          imageIndex + 2
                                        }`}
                                        loading="lazy"
                                        style={{
                                          width: "100%",
                                          maxWidth: "130px",
                                          height: "110px",
                                          objectFit: "cover",
                                        }}
                                      />
                                      <span>View full image</span>
                                    </button>
                                  )
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {needsMeasurements && (
                    <div className="place-order-measurements">
                      <h4>Stitching Measurements</h4>

                      <p className="place-order-helper">
                        Use a saved profile or enter new measurements.
                      </p>

                      <label className="place-order-label">
                        How would you like to provide measurements? *
                      </label>

                      <select
                        className="place-order-field"
                        value={item.measurement_mode}
                        onChange={(e) =>
                          updateItem(index, "measurement_mode", e.target.value)
                        }
                        required
                      >
                        <option value="">Choose an option</option>

                        {measurementProfiles.length > 0 && (
                          <option value="saved">
                            Use Existing Saved Measurements
                          </option>
                        )}

                        <option value="new">Enter New Measurements</option>

                        <option value="none">
                          Measurements Not Required for This Item
                        </option>
                      </select>

                      {item.measurement_mode === "saved" && (
                        <div className="place-order-measurement-section">
                          <label className="place-order-label">
                            Select Saved Measurement Profile *
                          </label>

                          <select
                            className="place-order-field"
                            value={item.measurement_profile}
                            onChange={(e) =>
                              selectMeasurementProfile(index, e.target.value)
                            }
                            required
                          >
                            <option value="">Select a saved profile</option>

                            {measurementProfiles.map((profile) => (
                              <option key={profile.name} value={profile.name}>
                                {profile.name}
                              </option>
                            ))}
                          </select>

                          {item.measurement_profile && (
                            <div className="place-order-measurement-values">
                              <h5>Saved Measurements</h5>

                              {MEASUREMENT_FIELDS.map((field) => {
                                const value = getNumericMeasurement(
                                  item.measurement_values[field.name]
                                );

                                return (
                                  <div
                                    key={field.name}
                                    className="place-order-measurement-row"
                                  >
                                    <span>{field.label}</span>

                                    <strong>
                                      {Number.isFinite(value)
                                        ? `${value} inches`
                                        : "Not saved"}
                                    </strong>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      {item.measurement_mode === "new" && (
                        <div className="place-order-measurement-section">
                          <label className="place-order-label">
                            Name for this Measurement Profile *
                          </label>

                          <input
                            className="place-order-field"
                            type="text"
                            value={item.new_profile_name}
                            onChange={(e) =>
                              updateItem(index, "new_profile_name", e.target.value)
                            }
                            placeholder="Example: My Blouse Measurements"
                            required
                          />

                          <p className="place-order-helper">
                            Enter all measurements in inches.
                          </p>

                          <div className="place-order-measurement-grid">
                            {MEASUREMENT_FIELDS.map((field) => (
                              <label
                                key={field.name}
                                className="place-order-label"
                              >
                                {field.label} (inches) *

                                <input
                                  className="place-order-field"
                                  type="number"
                                  min="0.1"
                                  step="0.1"
                                  value={
                                    item.measurement_values[field.name] || ""
                                  }
                                  onChange={(e) =>
                                    updateMeasurement(
                                      index,
                                      field.name,
                                      e.target.value
                                    )
                                  }
                                  placeholder={field.placeholder}
                                  required
                                />
                              </label>
                            ))}
                          </div>

                          <p className="place-order-helper">
                            These measurements will also be saved in My
                            Measurements.
                          </p>
                        </div>
                      )}

                      {item.measurement_mode === "none" && (
                        <p className="place-order-helper">
                          No body measurements will be attached to this item.
                        </p>
                      )}
                    </div>
                  )}

                  {!needsMeasurements && item.service_id && (
                    <p className="place-order-helper">
                      Body measurements are not required for this service.
                    </p>
                  )}

                  <label className="place-order-label">Quantity *</label>

                  <input
                    className="place-order-field"
                    type="number"
                    min="1"
                    step="1"
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(index, "quantity", e.target.value)
                    }
                    required
                  />

                  <label className="place-order-label">
                    Instructions for this item
                  </label>

                  <textarea
                    className="place-order-field"
                    value={item.item_instructions}
                    onChange={(e) =>
                      updateItem(index, "item_instructions", e.target.value)
                    }
                    placeholder="Describe your preferred stitching, fabric, or other details..."
                    rows="3"
                  />

                  {items.length > 1 && (
                    <button
                      type="button"
                      className="place-order-remove-button"
                      onClick={() => removeItem(index)}
                    >
                      Remove Item
                    </button>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              className="place-order-secondary-button"
              onClick={addItem}
            >
              + Add Another Service
            </button>
          </section>

          <section className="dashboard-card place-order-card place-order-details-card">
            <h3>Order Details</h3>

            <label className="place-order-label">Order Priority *</label>

            <select
              className="place-order-field"
              value={priority}
              onChange={(e) => handlePriorityChange(e.target.value)}
              required
            >
              <option value="normal">
                Normal — Standard pricing (50 hours or more)
              </option>

              <option value="urgent">
                Urgent — Service-specific additional charges (more than 24 hours)
              </option>
            </select>

            <div
              className={`place-order-priority-notice ${
                priority === "urgent"
                  ? "place-order-urgent-notice"
                  : "place-order-normal-notice"
              }`}
            >
              {priority === "normal" ? (
                <p>
                  Normal orders require at least 50 hours' advance notice.
                  No urgent charge applies.
                </p>
              ) : (
                <>
                  <p>
                    Urgent orders require more than 24 hours' advance notice.
                    The additional charge depends on the selected service.
                  </p>
                  <p className="place-order-helper">
                    {urgentChargeDescription}
                  </p>
                </>
              )}
            </div>

            <label className="place-order-label">
              Requested Completion Date and Time *
            </label>

            <input
              className="place-order-field"
              type="datetime-local"
              min={minimumDateTime}
              value={requestedDateTime}
              onChange={(e) => setRequestedDateTime(e.target.value)}
              required
            />

            <p className="place-order-helper">
              {priority === "normal"
                ? "Choose a date and time at least 50 hours from now."
                : "Choose a date and time more than 24 hours from now."}
            </p>

            <label className="place-order-label">Handover Method *</label>

            <select
              className="place-order-field"
              value={handoverMethod}
              onChange={(e) => handleHandoverChange(e.target.value)}
              required
            >
              <option value="">Select handover method</option>

              {HANDOVER_METHODS.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>

            {requiresAddress && (
              <div className="place-order-address-section">
                <h4>
                  {handoverMethod === "Post / Courier"
                    ? "Courier Delivery Address"
                    : "Select Pickup / Drop-off Address"}
                </h4>

                <p className="place-order-helper">
                  {handoverMethod === "Post / Courier"
                    ? "Select the address where the completed item should be delivered. Courier charges and tracking details will be confirmed separately."
                    : "Choose the saved address for home pickup/drop-off."}
                </p>

                {addresses.length === 0 ? (
                  <p className="place-order-address-warning">
                    You have no saved addresses. Please add an address in My
                    Profile before placing this order.
                  </p>
                ) : (
                  <>
                    <label className="place-order-label">
                      Saved Address *
                    </label>

                    <select
                      className="place-order-field"
                      value={deliveryAddressId}
                      onChange={(e) => setDeliveryAddressId(e.target.value)}
                      required
                    >
                      <option value="">Select a saved address</option>

                      {addresses.map((address) => (
                        <option key={address.id} value={address.id}>
                          {address.address_type || "Address"}
                          {address.is_default ? " (Default)" : ""}
                          {" — "}
                          {formatAddress(address)}
                        </option>
                      ))}
                    </select>

                    {selectedAddress && (
                      <div className="place-order-address-preview">
                        <strong>
                          {selectedAddress.address_type || "Saved Address"}
                        </strong>

                        <p>{formatAddress(selectedAddress)}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <label className="place-order-label">
              Additional Instructions
            </label>

            <textarea
              className="place-order-field"
              value={customerInstructions}
              onChange={(e) => setCustomerInstructions(e.target.value)}
              placeholder="Any additional information for the shop..."
              rows="4"
            />
          </section>

          <div className="place-order-important-notice">
            <strong>Important:</strong>

            <p>
              This is an order request. The shop will review your request and
              confirm availability, completion date, final price, courier
              charges and any additional charges.
            </p>
          </div>

          <section className="dashboard-card place-order-card">
            <h3>Price Summary</h3>

            <p className="place-order-helper">
              Every order item must have a selected design. Design prices are
              calculated from the selected designs. For urgent orders, each
              service has its own additional charge. Final tailoring fees,
              courier charges and any applicable extras will be confirmed by
              the shop.
            </p>

            <div className="place-order-price-summary">
              {priceSummary.rows.map((row, index) => (
                <div className="place-order-price-row" key={index}>
                  <div>
                    <strong>{row.serviceName}</strong>

                    <div className="place-order-helper">
                      {row.designName}
                    </div>

                    {priority === "urgent" && (
                      <div className="place-order-helper">
                        Urgent charge for this item:{" "}
                        {formatPrice(row.serviceUrgentCharge)}
                      </div>
                    )}
                  </div>

                  <span className="price-quantity">
                    Qty: {row.quantity}
                  </span>

                  <strong>
                    {row.lineTotal === null
                      ? "To be confirmed"
                      : formatPrice(row.lineTotal)}
                  </strong>
                </div>
              ))}

              <div className="place-order-price-row">
                <strong>Design subtotal</strong>
                <strong>{formatPrice(priceSummary.total)}</strong>
              </div>

              <div className="place-order-price-row">
                <div>
                  <strong>Urgent order charges</strong>

                  <div className="place-order-helper">
                    {priority === "urgent"
                      ? "Total of the selected services' urgent charges"
                      : "Not applicable to normal orders"}
                  </div>
                </div>

                <strong>
                  {formatPrice(priceSummary.urgentCharge)}
                </strong>
              </div>

              <div
                className="place-order-price-row"
                style={{
                  borderTop: "2px solid var(--border-color, #888)",
                  marginTop: "8px",
                  paddingTop: "14px",
                  fontSize: "16px",
                }}
              >
                <strong>Estimated Grand Total</strong>

                <strong>
                  {priceSummary.hasUnpricedDesign
                    ? `At least ${formatPrice(priceSummary.grandTotal)}`
                    : formatPrice(priceSummary.grandTotal)}
                </strong>
              </div>

              {priceSummary.hasUnpricedDesign && (
                <p className="place-order-helper">
                  One or more selected designs do not have a price yet.
                  The displayed total is provisional and the shop will
                  confirm the missing prices.
                </p>
              )}

              <p className="place-order-helper">
                This is an estimated amount. Final tailoring fees,
                courier charges and other applicable extras will be
                confirmed by the shop.
              </p>
            </div>
          </section>

          <button
            type="submit"
            className="place-order-submit-button"
            disabled={
              submitting ||
              (requiresAddress && addresses.length === 0)
            }
          >
            {submitting ? "Submitting..." : "Submit Order"}
          </button>
        </form>
      )}

      {previewImage && (
        <div
          className="place-order-image-modal"
          onClick={() => setPreviewImage("")}
          role="presentation"
        >
          <button
            type="button"
            className="place-order-image-modal-close"
            onClick={() => setPreviewImage("")}
            aria-label="Close image preview"
          >
            ×
          </button>

          <img
            src={previewImage}
            alt="Full-size design preview"
            className="place-order-image-modal-content"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
