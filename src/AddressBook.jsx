
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

const emptyAddress = {
  address_type: "Home",
  full_address: "",
  city: "",
  state: "",
  postal_code: "",
  is_default: false,
};

export default function AddressBook() {
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState(emptyAddress);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    loadAddresses();
  }, []);

  async function loadAddresses() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please log in to manage addresses.");

      setUserId(user.id);

      const { data, error: addressError } = await supabase
        .from("customer_addresses")
        .select(
          "id, address_type, full_address, city, state, postal_code, is_default, created_at"
        )
        .eq("customer_id", user.id)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });

      if (addressError) throw addressError;

      setAddresses(data || []);
    } catch (err) {
      console.error("Address loading error:", err);
      setError(err.message || "Unable to load saved addresses.");
    } finally {
      setLoading(false);
    }
  }

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function openAddForm() {
    setForm({
      ...emptyAddress,
      is_default: addresses.length === 0,
    });
    setEditingId(null);
    setMessage("");
    setError("");
    setShowForm(true);
  }

  function openEditForm(address) {
    setForm({
      address_type: address.address_type || "Home",
      full_address: address.full_address || "",
      city: address.city || "",
      state: address.state || "",
      postal_code: address.postal_code || "",
      is_default: Boolean(address.is_default),
    });

    setEditingId(address.id);
    setMessage("");
    setError("");
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyAddress);
    setError("");
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!form.full_address.trim()) {
      setError("Please enter your full address.");
      return;
    }

    if (!form.city.trim()) {
      setError("Please enter your city.");
      return;
    }

    if (!form.state.trim()) {
      setError("Please enter your state.");
      return;
    }

    if (!form.postal_code.trim()) {
      setError("Please enter your postal code.");
      return;
    }

    if (!userId) {
      setError("Please log in again.");
      return;
    }

    setSaving(true);

    try {
      // Clear the previous default before setting another address.
      if (form.is_default) {
        const { error: defaultError } = await supabase
          .from("customer_addresses")
          .update({ is_default: false })
          .eq("customer_id", userId);

        if (defaultError) throw defaultError;
      }

      const addressData = {
        customer_id: userId,
        address_type: form.address_type,
        full_address: form.full_address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        postal_code: form.postal_code.trim(),
        is_default: form.is_default,
      };

      if (editingId) {
        const { error: updateError } = await supabase
          .from("customer_addresses")
          .update(addressData)
          .eq("id", editingId)
          .eq("customer_id", userId);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from("customer_addresses")
          .insert(addressData);

        if (insertError) throw insertError;
      }

      setMessage(
        editingId
          ? "Address updated successfully."
          : "Address added successfully."
      );

      setShowForm(false);
      setEditingId(null);
      setForm(emptyAddress);

      await loadAddresses();
    } catch (err) {
      console.error("Address save error:", err);
      setError(err.message || "Unable to save address.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteAddress(addressId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this saved address?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const { error: deleteError } = await supabase
        .from("customer_addresses")
        .delete()
        .eq("id", addressId)
        .eq("customer_id", userId);

      if (deleteError) throw deleteError;

      setMessage("Address deleted successfully.");
      await loadAddresses();
    } catch (err) {
      console.error("Address deletion error:", err);
      setError(err.message || "Unable to delete address.");
    }
  }

  async function makeDefault(addressId) {
    setError("");
    setMessage("");

    try {
      const { error: clearError } = await supabase
        .from("customer_addresses")
        .update({ is_default: false })
        .eq("customer_id", userId);

      if (clearError) throw clearError;

      const { error: updateError } = await supabase
        .from("customer_addresses")
        .update({ is_default: true })
        .eq("id", addressId)
        .eq("customer_id", userId);

      if (updateError) throw updateError;

      setMessage("Default address updated.");
      await loadAddresses();
    } catch (err) {
      console.error("Default address error:", err);
      setError(err.message || "Unable to update default address.");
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

  return (
    <section className="dashboard-card" style={{ marginTop: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <h3 style={{ marginBottom: 5 }}>My Address Book</h3>
          <p style={{ marginTop: 0, color: "#777" }}>
            Manage your pickup and drop-off addresses.
          </p>
        </div>

        <button type="button" onClick={openAddForm}>
          + Add New Address
        </button>
      </div>

      {error && (
        <div style={messageErrorStyle}>
          {error}
        </div>
      )}

      {message && (
        <div style={messageSuccessStyle}>
          {message}
        </div>
      )}

      {loading ? (
        <p>Loading saved addresses...</p>
      ) : addresses.length === 0 ? (
        <div
          style={{
            padding: 20,
            textAlign: "center",
            background: "#fff8f4",
            borderRadius: 10,
          }}
        >
          <p>You haven't saved any addresses yet.</p>
          <p style={{ color: "#777", fontSize: 14 }}>
            Add an address to use Home pickup/drop-off when placing orders.
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {addresses.map((address) => (
            <div
              key={address.id}
              style={{
                border: "1px solid #eadde1",
                borderRadius: 10,
                padding: 16,
                background: address.is_default ? "#fff8f4" : "white",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div>
                  <strong>{address.address_type || "Address"}</strong>

                  {address.is_default && (
                    <span
                      style={{
                        marginLeft: 8,
                        fontSize: 12,
                        color: "#762d46",
                        fontWeight: 600,
                      }}
                    >
                      Default
                    </span>
                  )}
                </div>
              </div>

              <p style={{ lineHeight: 1.6 }}>
                {formatAddress(address)}
              </p>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  onClick={() => openEditForm(address)}
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => deleteAddress(address.id)}
                >
                  Delete
                </button>

                {!address.is_default && (
                  <button
                    type="button"
                    onClick={() => makeDefault(address.id)}
                  >
                    Set as Default
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          style={{
            marginTop: 22,
            padding: 18,
            border: "1px solid #eadde1",
            borderRadius: 10,
            background: "#fffaf8",
          }}
        >
          <h3>{editingId ? "Edit Address" : "Add New Address"}</h3>

          <label>Address Type *</label>
          <select
            value={form.address_type}
            onChange={(e) =>
              updateField("address_type", e.target.value)
            }
            style={fieldStyle}
          >
            <option value="Home">Home</option>
            <option value="Work">Work</option>
            <option value="Other">Other</option>
          </select>

          <label>Full Address *</label>
          <textarea
            value={form.full_address}
            onChange={(e) =>
              updateField("full_address", e.target.value)
            }
            placeholder="House number, street, area, landmark..."
            rows="3"
            required
            style={fieldStyle}
          />

          <label>City *</label>
          <input
            value={form.city}
            onChange={(e) => updateField("city", e.target.value)}
            required
            style={fieldStyle}
          />

          <label>State *</label>
          <input
            value={form.state}
            onChange={(e) => updateField("state", e.target.value)}
            required
            style={fieldStyle}
          />

          <label>Postal Code *</label>
          <input
            value={form.postal_code}
            onChange={(e) =>
              updateField("postal_code", e.target.value)
            }
            required
            style={fieldStyle}
          />

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              marginTop: 8,
              marginBottom: 18,
            }}
          >
            <input
              type="checkbox"
              checked={form.is_default}
              onChange={(e) =>
                updateField("is_default", e.target.checked)
              }
            />
            Set as my default address
          </label>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : editingId
                ? "Update Address"
                : "Save Address"}
            </button>

            <button type="button" onClick={cancelForm}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

const fieldStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: 11,
  marginTop: 7,
  marginBottom: 16,
  border: "1px solid #d9c8ce",
  borderRadius: 7,
  fontSize: 14,
};

const messageErrorStyle = {
  padding: 12,
  marginTop: 14,
  marginBottom: 14,
  borderRadius: 8,
  background: "#fff0f0",
  color: "#a12626",
};

const messageSuccessStyle = {
  padding: 12,
  marginTop: 14,
  marginBottom: 14,
  borderRadius: 8,
  background: "#edf9ef",
  color: "#246b35",
};

