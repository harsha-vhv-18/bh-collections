
import "./App.css";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import Auth from "./Auth";
import CustomerDashboard from "./CustomerDashboard";
import AdminDashboard from "./AdminDashboard";

const DEFAULT_HOMEPAGE = {
  top_bar: "Crafted with care · Designed with elegance",
  hero_eyebrow: "WELCOME TO BH COLLECTIONS",
  hero_title_first: "Every Stitch",
  hero_title_second: "Tells a",
  hero_title_highlight: "Story.",
  hero_description:
    "Bringing your style to life with beautiful tailoring, elegant embroidery and attention to every detail.",
  hero_note: "Made with love. Stitched with perfection.",
  services_eyebrow: "WHAT WE OFFER",
  services_title: "Our",
  services_highlight: "Services",
  services_description:
    "From everyday tailoring to special occasion designs, we care about every stitch.",
  designs_eyebrow: "OUR COLLECTION",
  designs_title: "Explore Our",
  designs_highlight: "Designs",
  designs_description:
    "Discover beautiful pre-designed creations from BH COLLECTIONS.",
  about_eyebrow: "A LITTLE ABOUT US",
  about_title: "Made with care,",
  about_highlight: "just for you.",
  about_description:
    "At BH COLLECTIONS, we believe every outfit deserves attention, creativity and a perfect finish. Our goal is to make your ideas look beautiful through thoughtful tailoring and embroidery.",
  contact_eyebrow: "LET'S CREATE SOMETHING BEAUTIFUL",
  contact_title: "Get in Touch",
  contact_description:
    "Contact BH COLLECTIONS to discuss your tailoring and embroidery requirements.",
  contact_note: "Business contact details will be added before launch.",
};

const DEFAULT_SERVICES = [
  {
    id: "default-1",
    name: "Blouse Stitching",
    description: "Beautifully tailored blouses designed for your style.",
  },
  {
    id: "default-2",
    name: "Designer Blouses",
    description: "Elegant designs for weddings and special occasions.",
  },
  {
    id: "default-3",
    name: "Machine Embroidery",
    description: "Detailed embroidery to make every outfit special.",
  },
  {
    id: "default-4",
    name: "Alterations",
    description: "Careful fitting and finishing for your garments.",
  },
  {
    id: "default-5",
    name: "Saree Falls",
    description: "Neat and professional saree falls stitching.",
  },
  {
    id: "default-6",
    name: "Saree Pico",
    description: "Beautiful finishing for your favourite sarees.",
  },
];

const HOME_SECTIONS = [
  { id: "home", label: "Home" },
  { id: "services", label: "Services" },
  { id: "designs", label: "Design Gallery" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
];

function getPublicImageUrl(value) {
  if (!value || typeof value !== "string") return "";

  const image = value.trim();

  if (
    image.startsWith("https://") ||
    image.startsWith("http://") ||
    image.startsWith("data:") ||
    image.startsWith("blob:")
  ) {
    return image;
  }

  const cleanPath = image.replace(/^\/+/, "");

  return supabase.storage
    .from("design-images")
    .getPublicUrl(cleanPath).data.publicUrl;
}

function getDesignImage(design) {
  if (!design) return "";

  const images = [
    ...(Array.isArray(design.image_urls) ? design.image_urls : []),
    design.image_url,
  ].filter(Boolean);

  return getPublicImageUrl(images[0] || "");
}

function App() {
  const [showAuth, setShowAuth] = useState(false);

  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem("bh-customer-theme") === "dark"
        ? "dark"
        : "light";
    } catch {
      return "light";
    }
  });

  const [session, setSession] = useState(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  const [adminProfile, setAdminProfile] = useState(null);
  const [isCheckingAdmin, setIsCheckingAdmin] = useState(false);

  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [authRevision, setAuthRevision] = useState(0);

  // HOMEPAGE DATA
  const [homepage, setHomepage] = useState(DEFAULT_HOMEPAGE);
  const [services, setServices] = useState(DEFAULT_SERVICES);
  const [featuredDesigns, setFeaturedDesigns] = useState([]);
  const [isLoadingHomepage, setIsLoadingHomepage] = useState(true);
  const [homepageImagePreview, setHomepageImagePreview] = useState("");

  // HOMEPAGE NAVIGATION AND SEARCH
  const [activeSection, setActiveSection] = useState("home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [homepageSearch, setHomepageSearch] = useState("");
  const [showHomepageSearch, setShowHomepageSearch] = useState(false);

  // CONTACT ENQUIRY FORM
  const [contactForm, setContactForm] = useState({
    full_name: "",
    phone: "",
    email: "",
    subject: "",
    message: "",
  });

  const [isSubmittingContact, setIsSubmittingContact] = useState(false);
  const [contactFormMessage, setContactFormMessage] = useState("");
  const [contactFormMessageType, setContactFormMessageType] = useState("");

  // LOAD HOMEPAGE CONTENT FROM SUPABASE
  useEffect(() => {
    let isMounted = true;

    async function loadHomepage() {
      setIsLoadingHomepage(true);

      try {
        const [
          { data: settingsRow, error: settingsError },
          { data: serviceRows, error: servicesError },
        ] = await Promise.all([
          supabase
            .from("website_settings")
            .select("settings")
            .eq("singleton_id", 1)
            .maybeSingle(),

          supabase
            .from("services")
            .select(
              "id, name, description, cover_image_url, display_order, is_active"
            )
            .eq("is_active", true)
            .order("display_order", { ascending: true }),
        ]);

        if (!isMounted) return;

        let featuredDesignIds = [];

        if (settingsError) {
          console.error(
            "Homepage settings could not be loaded:",
            settingsError.message
          );
        } else {
          const savedHomepage = settingsRow?.settings?.homepage;

          if (savedHomepage && typeof savedHomepage === "object") {
            setHomepage((previous) => ({
              ...previous,
              ...savedHomepage,
            }));

            featuredDesignIds = Array.isArray(
              savedHomepage.featured_design_ids
            )
              ? savedHomepage.featured_design_ids.filter(
                  (id) => id !== null && id !== undefined
                )
              : [];
          }
        }

        if (servicesError) {
          console.error(
            "Homepage services could not be loaded:",
            servicesError.message
          );
        } else {
          setServices(
            (serviceRows || []).map((service, index) => ({
              ...service,
              number: String(index + 1).padStart(2, "0"),
            }))
          );
        }

        if (featuredDesignIds.length === 0) {
          setFeaturedDesigns([]);
        } else {
          const { data: designRows, error: designsError } =
            await supabase
              .from("designs")
              .select(
                "id, title, category, description, image_url, image_urls, is_active"
              )
              .eq("is_active", true)
              .in("id", featuredDesignIds);

          if (!isMounted) return;

          if (designsError) {
            console.error(
              "Homepage featured designs could not be loaded:",
              designsError.message
            );

            setFeaturedDesigns([]);
          } else {
            const designMap = new Map(
              (designRows || []).map((design) => [
                String(design.id),
                design,
              ])
            );

            const orderedDesigns = featuredDesignIds
              .map((id) => designMap.get(String(id)))
              .filter(
                (design) => design && getDesignImage(design)
              );

            setFeaturedDesigns(orderedDesigns);
          }
        }
      } catch (error) {
        console.error("Homepage loading error:", error);

        if (isMounted) {
          setFeaturedDesigns([]);
        }
      } finally {
        if (isMounted) {
          setIsLoadingHomepage(false);
        }
      }
    }

    loadHomepage();

    const handleHomepageUpdate = () => {
      loadHomepage();
    };

    window.addEventListener(
      "bh-homepage-updated",
      handleHomepageUpdate
    );

    return () => {
      isMounted = false;

      window.removeEventListener(
        "bh-homepage-updated",
        handleHomepageUpdate
      );
    };
  }, []);

  // GLOBAL THEME EVENT
  useEffect(() => {
    const handleThemeChange = (event) => {
      if (event.detail === "dark" || event.detail === "light") {
        setTheme(event.detail);
      }
    };

    window.addEventListener("bh-theme-change", handleThemeChange);

    return () =>
      window.removeEventListener("bh-theme-change", handleThemeChange);
  }, []);

  // APPLY THEME
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;

    try {
      window.localStorage.setItem("bh-customer-theme", theme);
    } catch (error) {
      console.warn("Unable to save theme preference:", error);
    }
  }, [theme]);

  // DIRECT HOMEPAGE SECTION SWITCHING
  function navigateHomeSection(event, sectionId) {
    event?.preventDefault();

    const section = document.getElementById(sectionId);
    if (!section) return;

    setActiveSection(sectionId);
    setMobileMenuOpen(false);
    setShowHomepageSearch(false);
    setHomepageSearch("");

    document.querySelectorAll("[data-home-section]").forEach((element) => {
      element.hidden = element.id !== sectionId;
    });

    section.hidden = false;

    const welcomeStrip = document.querySelector(".welcome-strip");

    if (welcomeStrip) {
      welcomeStrip.hidden = sectionId !== "home";
    }

    document.querySelectorAll("[data-home-only]").forEach((element) => {
      element.hidden = sectionId !== "home";
    });

    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}#${sectionId}`
    );

    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }

  // INITIAL SECTION AND BROWSER HASH NAVIGATION
  useEffect(() => {
    const getSectionFromHash = () => {
      const hash = window.location.hash.replace("#", "");
      return HOME_SECTIONS.some((item) => item.id === hash)
        ? hash
        : "home";
    };

    const initialSection = getSectionFromHash();

    const showSection = (sectionId) => {
      const selected = HOME_SECTIONS.some(
        (item) => item.id === sectionId
      )
        ? sectionId
        : "home";

      setActiveSection(selected);

      document.querySelectorAll("[data-home-section]").forEach((element) => {
        element.hidden = element.id !== selected;
      });

      const welcomeStrip = document.querySelector(".welcome-strip");

      if (welcomeStrip) {
        welcomeStrip.hidden = selected !== "home";
      }

      document.querySelectorAll("[data-home-only]").forEach((element) => {
        element.hidden = selected !== "home";
      });
    };

    const handleHashChange = () => {
      showSection(getSectionFromHash());

      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "instant",
      });
    };

    showSection(initialSection);

    window.addEventListener("hashchange", handleHashChange);

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  function openAuth() {
    setMobileMenuOpen(false);
    setShowAuth(true);
  }

  // SUBMIT PUBLIC CONTACT ENQUIRY
  async function handleContactSubmit(event) {
    event.preventDefault();

    if (isSubmittingContact) return;

    const fullName = contactForm.full_name.trim();
    const phone = contactForm.phone.trim();
    const email = contactForm.email.trim();
    const subject = contactForm.subject.trim();
    const message = contactForm.message.trim();

    if (!fullName || !phone || !subject || !message) {
      setContactFormMessage("Please fill in all required fields.");
      setContactFormMessageType("error");
      return;
    }

    const cleanedPhone = phone.replace(/[\s()+-]/g, "");

    if (!/^\d{10,15}$/.test(cleanedPhone)) {
      setContactFormMessage("Please enter a valid phone number.");
      setContactFormMessageType("error");
      return;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setContactFormMessage("Please enter a valid email address.");
      setContactFormMessageType("error");
      return;
    }

    setIsSubmittingContact(true);
    setContactFormMessage("");
    setContactFormMessageType("");

    try {
      const { error } = await supabase
        .from("contact_enquiries")
        .insert([
          {
            full_name: fullName,
            phone,
            email: email || null,
            subject,
            message,
            status: "new",
          },
        ]);

      if (error) {
        console.error("Contact enquiry submission error:", error);
        throw error;
      }

      setContactForm({
        full_name: "",
        phone: "",
        email: "",
        subject: "",
        message: "",
      });

      setContactFormMessage(
        "Thank you! Your enquiry has been submitted successfully. BH COLLECTIONS will get back to you."
      );

      setContactFormMessageType("success");
    } catch (error) {
      console.error("Contact form error:", error);

      setContactFormMessage(
        "Unable to submit your enquiry right now. Please try again."
      );

      setContactFormMessageType("error");
    } finally {
      setIsSubmittingContact(false);
    }
  }

  // RESTORE SESSION AND LISTEN FOR AUTH CHANGES
  useEffect(() => {
    let isMounted = true;

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        console.error("Supabase session error:", error.message);
      }

      if (isMounted) {
        const restoredSession = data?.session ?? null;

        setSession(restoredSession);
        setAdminProfile(null);
        setIsCheckingAdmin(Boolean(restoredSession));
        setIsCheckingSession(false);
      }
    }

    loadSession();

    const {
      data: { subscription },
    } = 
supabase.auth.onAuthStateChange((event, newSession) => {
  setSession(newSession);

  // Only reverify when authentication or user details actually change.
  if (event === "SIGNED_IN" || event === "USER_UPDATED") {
    setAdminProfile(null);
    setIsCheckingAdmin(Boolean(newSession));
    setAuthRevision((revision) => revision + 1);
  }

  // Password recovery
  if (event === "PASSWORD_RECOVERY") {
    setIsPasswordRecovery(true);
    setShowAuth(false);
    return;
  }

  // Sign out
  if (event === "SIGNED_OUT") {
    setAdminProfile(null);
    setIsCheckingAdmin(false);
    setIsPasswordRecovery(false);
    setShowAuth(false);
  }

  if (newSession && event === "SIGNED_IN") {
    setShowAuth(false);
  }
});


    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // VERIFY ACTIVE ADMIN
  useEffect(() => {
    let isMounted = true;

    async function verifyAdmin() {
      if (!session?.user?.id) {
        setAdminProfile(null);
        setIsCheckingAdmin(false);
        return;
      }

      setIsCheckingAdmin(true);

      const { data, error } = await supabase
        .from("admin_profiles")
        .select("id, full_name, role, is_active")
        .eq("id", session.user.id)
        .eq("role", "admin")
        .eq("is_active", true)
        .maybeSingle();

      if (!isMounted) return;

      if (error) {
        console.error("Admin verification error:", error.message);
        setAdminProfile(null);
      } else {
        setAdminProfile(data || null);
      }

      setIsCheckingAdmin(false);
    }

    verifyAdmin();

    return () => {
      isMounted = false;
    };
  }, [session?.user?.id, authRevision]);

  async function handleCustomerLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Sign-out error:", error.message);
    }
  }

  // HOMEPAGE SEARCH
  const searchTerm = homepageSearch.trim().toLowerCase();

  const matchingServices = services.filter((service) =>
    `${service.name || ""} ${service.description || ""}`
      .toLowerCase()
      .includes(searchTerm)
  );

  const matchingDesigns = featuredDesigns.filter((design) =>
    `${design.title || ""} ${design.category || ""} ${design.description || ""}`
      .toLowerCase()
      .includes(searchTerm)
  );

  // SESSION CHECK
  if (isCheckingSession) {
    return (
      <div className="auth-overlay">
        <div className="auth-card">
          <div className="auth-brand">BH COLLECTIONS</div>
          <p className="auth-subtitle">Checking your session...</p>
        </div>
      </div>
    );
  }

  // PASSWORD RECOVERY
  if (isPasswordRecovery && session) {
    return (
      <Auth
        initialMode="recovery"
        onPasswordUpdated={() => {
          setIsPasswordRecovery(false);
          setAuthRevision((revision) => revision + 1);
        }}
      />
    );
  }

  // ADMIN CHECK
  if (session && isCheckingAdmin) {
    return (
      <div className="auth-overlay">
        <div className="auth-card">
          <div className="auth-brand">BH COLLECTIONS</div>
          <p className="auth-subtitle">Verifying your account...</p>
        </div>
      </div>
    );
  }

  // ADMIN DASHBOARD
  if (session && adminProfile) {
    return (
      <AdminDashboard
        adminName={adminProfile.full_name || "Administrator"}
        onLogout={handleCustomerLogout}
      />
    );
  }

  // CUSTOMER DASHBOARD
  if (session) {
    const customerName =
      session.user.user_metadata?.full_name ||
      session.user.user_metadata?.name ||
      session.user.email?.split("@")[0] ||
      "Customer";

    return (
      <CustomerDashboard
        customerName={customerName}
        onLogout={handleCustomerLogout}
      />
    );
  }

  return (
    <div className="website">
      {/* TOP BAR */}
      <div className="top-bar">
        {homepage.top_bar}
      </div>

      {/* HEADER */}
      <header className="header">
        <a
          href="#home"
          className="brand"
          onClick={(event) => navigateHomeSection(event, "home")}
        >
          <div className="brand-logo">BH</div>

          <div>
            <h1>BH COLLECTIONS</h1>
            <span>TAILORING & EMBROIDERY</span>
          </div>
        </a>

        <button
          type="button"
          className="home-mobile-menu-toggle"
          onClick={() => setMobileMenuOpen((open) => !open)}
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? "×" : "☰"}
        </button>

        <nav className={mobileMenuOpen ? "home-nav home-nav-open" : "home-nav"}>
          {HOME_SECTIONS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={activeSection === item.id ? "active" : ""}
              onClick={(event) => navigateHomeSection(event, item.id)}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="home-search-toggle"
            onClick={() => setShowHomepageSearch((visible) => !visible)}
            aria-label="Search homepage"
            title="Search"
          >
            ⌕
          </button>

          <button
            type="button"
            className="home-theme-toggle"
            onClick={() =>
              setTheme((current) =>
                current === "light" ? "dark" : "light"
              )
            }
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
          >
            <span aria-hidden="true">
              {theme === "light" ? "🌙" : "☀️"}
            </span>
            <span>{theme === "light" ? "Dark" : "Light"}</span>
          </button>

          <button
            type="button"
            className="header-button"
            onClick={openAuth}
          >
            Sign In / Register
          </button>
        </div>
      </header>

      {/* SEARCH PANEL */}
      {showHomepageSearch && (
        <div className="home-search-panel">
          <div className="home-search-inner">
            <span>⌕</span>

            <input
              type="search"
              placeholder="Search services and featured designs..."
              value={homepageSearch}
              onChange={(event) => setHomepageSearch(event.target.value)}
              autoFocus
            />

            <button
              type="button"
              onClick={() => {
                setShowHomepageSearch(false);
                setHomepageSearch("");
              }}
              aria-label="Close search"
            >
              ×
            </button>
          </div>

          {searchTerm && (
            <div className="home-search-results">
              <div>
                <strong>Services</strong>

                {matchingServices.length ? (
                  matchingServices.map((service) => (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => navigateHomeSection(null, "services")}
                    >
                      {service.name}
                    </button>
                  ))
                ) : (
                  <p>No matching services.</p>
                )}
              </div>

              <div>
                <strong>Featured designs</strong>

                {matchingDesigns.length ? (
                  matchingDesigns.map((design) => (
                    <button
                      key={design.id}
                      type="button"
                      onClick={() => navigateHomeSection(null, "designs")}
                    >
                      {design.title}
                    </button>
                  ))
                ) : (
                  <p>No matching featured designs.</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <main>
        {/* HERO */}
        <section className="hero" id="home" data-home-section>
          <div className="hero-content">
            <p className="eyebrow">{homepage.hero_eyebrow}</p>

            <h2>
              {homepage.hero_title_first}
              <br />
              {homepage.hero_title_second}{" "}
              <span>{homepage.hero_title_highlight}</span>
            </h2>

            <p className="hero-description">
              {homepage.hero_description}
            </p>

            <div className="hero-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => navigateHomeSection(null, "services")}
              >
                Explore Our Services
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={() => navigateHomeSection(null, "designs")}
              >
                View Designs
              </button>
            </div>

            <p className="hero-note">{homepage.hero_note}</p>
          </div>

          <div className="hero-art">
            <div className="art-circle"></div>

            <div className="art-card">
              <span className="art-flower">✿</span>
              <p>Elegance in</p>
              <h3>Every Detail</h3>
              <span className="art-line"></span>
              <small>BH COLLECTIONS</small>
            </div>

            <span className="art-decoration decoration-one">✧</span>
            <span className="art-decoration decoration-two">✿</span>
          </div>
        </section>

        {/* WELCOME STRIP */}
        <section className="welcome-strip">
          <p>Thoughtful designs</p>
          <span>✦</span>
          <p>Beautiful stitching</p>
          <span>✦</span>
          <p>Personal attention</p>
        </section>

        {/* SERVICES */}
        <section
          className="services section"
          id="services"
          data-home-section
          hidden
        >
          <div className="section-heading">
            <p className="eyebrow">{homepage.services_eyebrow}</p>

            <h2>
              {homepage.services_title}{" "}
              <span>{homepage.services_highlight}</span>
            </h2>

            <p>{homepage.services_description}</p>
          </div>

          <div className="service-grid">
            {services.map((service, index) => (
              <article className="service-card" key={service.id}>
                <span className="service-number">
                  {String(index + 1).padStart(2, "0")}
                </span>

                {service.cover_image_url ? (
                  <button
                    type="button"
                    className="home-service-image-button"
                    onClick={() =>
                      setHomepageImagePreview(
                        getPublicImageUrl(service.cover_image_url)
                      )
                    }
                    aria-label={`View ${service.name} image`}
                  >
                    <img
                      src={getPublicImageUrl(service.cover_image_url)}
                      alt={service.name}
                      loading="lazy"
                    />
                  </button>
                ) : (
                  <div className="service-icon">✿</div>
                )}

                <h3>{service.name}</h3>
                <p>{service.description || ""}</p>
              </article>
            ))}
          </div>

          {!isLoadingHomepage && services.length === 0 && (
            <p className="home-empty-message">
              Our services will be displayed here soon.
            </p>
          )}
        </section>

        {/* FEATURED DESIGNS */}
        <section
          className="designs section"
          id="designs"
          data-home-section
          hidden
        >
          <div className="section-heading">
            <p className="eyebrow">{homepage.designs_eyebrow}</p>

            <h2>
              {homepage.designs_title}{" "}
              <span>{homepage.designs_highlight}</span>
            </h2>

            <p>{homepage.designs_description}</p>
          </div>

          <div className="featured-designs">
            {featuredDesigns.map((design, index) => {
              const imageUrl = getDesignImage(design);

              return (
                <article className="featured-design-card" key={design.id}>
                  <div className="featured-design-image">
                    <button
                      type="button"
                      className="home-featured-image-button"
                      onClick={() => setHomepageImagePreview(imageUrl)}
                      aria-label={`View ${design.title} image`}
                    >
                      <img
                        src={imageUrl}
                        alt={design.title}
                        loading="lazy"
                      />
                    </button>

                    <span className="featured-design-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="featured-design-info">
                    <span>{design.category || "BH COLLECTIONS"}</span>
                    <h3>{design.title}</h3>
                    <p>{design.description || ""}</p>
                  </div>
                </article>
              );
            })}
          </div>

          {!isLoadingHomepage && featuredDesigns.length === 0 && (
            <p className="home-empty-message">
              New designs will be displayed here soon.
            </p>
          )}

          <div className="gallery-action">
            <button
              type="button"
              className="primary-button"
              onClick={openAuth}
            >
              Explore Full Gallery
            </button>
          </div>
        </section>

        {/* ABOUT */}
        <section
          className="about section"
          id="about"
          data-home-section
          hidden
        >
          {/* EXISTING ABOUT INTRODUCTION — PRESERVED */}
          <div className="about-mark">BH</div>

          <div>
            <p className="eyebrow">{homepage.about_eyebrow}</p>

            <h2>
              {homepage.about_title}{" "}
              <span>{homepage.about_highlight}</span>
            </h2>

            <p>{homepage.about_description}</p>
          </div>

          {/* NEW OUR STORY CONTENT */}
          <div className="home-our-story">
            <div className="home-our-story-content">
              <p className="eyebrow">OUR STORY</p>

              <h2>
                A Passion for <span>Beautiful Creations</span>
              </h2>

              <p>
                BH COLLECTIONS is built around a love for tailoring,
                embroidery and creative design. Every garment is approached
                with care, patience and attention to detail.
              </p>

              <p>
                From elegant blouse stitching to beautiful designer work
                and machine embroidery, we aim to bring each customer's
                ideas to life. We also welcome customers who want to choose
                from our own designs and collections.
              </p>

              <p>
                Our focus is simple: thoughtful service, careful
                craftsmanship and creations made with a personal touch.
              </p>
            </div>

            <div className="home-our-story-highlight">
              <span className="home-our-story-flower">✿</span>
              <p>Made with love</p>
              <h3>Stitched with care.</h3>
              <span className="home-our-story-line"></span>
              <small>BH COLLECTIONS · TAILORING & EMBROIDERY</small>
            </div>
          </div>
        </section>

        {/* WHY CHOOSE US — HOME ONLY, PRESERVED */}
        <section className="home-why-section" data-home-only>
          <div className="section-heading">
            <p className="eyebrow">THE BH DIFFERENCE</p>
            <h2>
              Why Choose <span>BH COLLECTIONS?</span>
            </h2>
            <p>Thoughtful craftsmanship with a personal touch.</p>
          </div>

          <div className="home-benefit-grid">
            <article className="home-benefit-card">
              <span>✿</span>
              <h3>Personal Attention</h3>
              <p>Careful attention to your design and preferences.</p>
            </article>

            <article className="home-benefit-card">
              <span>✧</span>
              <h3>Detailed Craftsmanship</h3>
              <p>Thoughtful stitching and embroidery in every creation.</p>
            </article>

            <article className="home-benefit-card">
              <span>♡</span>
              <h3>Made with Care</h3>
              <p>Every garment receives individual attention.</p>
            </article>
          </div>
        </section>

        {/* HOW IT WORKS — HOME ONLY, PRESERVED */}
        <section className="home-process-section" data-home-only>
          <div className="section-heading">
            <p className="eyebrow">YOUR DESIGN JOURNEY</p>
            <h2>
              How It <span>Works</span>
            </h2>
            <p>A simple way to begin your next beautiful creation.</p>
          </div>

          <div className="home-process-grid">
            <article className="home-process-card">
              <span>01</span>
              <h3>Explore Designs</h3>
              <p>Discover available designs in our collection.</p>
            </article>

            <article className="home-process-card">
              <span>02</span>
              <h3>Choose Your Style</h3>
              <p>Select a design and provide your order details.</p>
            </article>

            <article className="home-process-card">
              <span>03</span>
              <h3>Share Measurements</h3>
              <p>Provide your measurements and preferences.</p>
            </article>

            <article className="home-process-card">
              <span>04</span>
              <h3>Enjoy Your Creation</h3>
              <p>Follow your order through your customer account.</p>
            </article>
          </div>
        </section>

        {/* CONTACT ENQUIRY FORM */}
        <section
          className="contact section"
          id="contact"
          data-home-section
          hidden
        >
          <div className="section-heading">
            <p className="eyebrow">{homepage.contact_eyebrow}</p>

            <h2>{homepage.contact_title}</h2>

            <p>{homepage.contact_description}</p>
          </div>

          <div
            className="contact-enquiry-card"
            style={{
              maxWidth: "650px",
              width: "100%",
              margin: "35px auto 0",
              padding: "30px",
              borderRadius: "18px",
              background: "var(--card-bg, #ffffff)",
              border: "1px solid var(--border-color, #e8e0d8)",
              boxShadow: "0 8px 30px rgba(0,0,0,0.06)",
              textAlign: "left",
              boxSizing: "border-box",
            }}
          >
            <h3 style={{ marginTop: 0, marginBottom: "8px" }}>
              Send Us an Enquiry
            </h3>

            <p style={{ marginBottom: "25px" }}>
              Tell us what you need. We would be happy to hear from you.
            </p>

            <form onSubmit={handleContactSubmit}>
              <div style={{ marginBottom: "18px" }}>
                <label
                  htmlFor="contact-full-name"
                  style={{ display: "block", marginBottom: "7px" }}
                >
                  Full Name *
                </label>

                <input
                  id="contact-full-name"
                  type="text"
                  placeholder="Enter your full name"
                  value={contactForm.full_name}
                  onChange={(event) =>
                    setContactForm((previous) => ({
                      ...previous,
                      full_name: event.target.value,
                    }))
                  }
                  maxLength={100}
                  required
                  disabled={isSubmittingContact}
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-color, #ddd)",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div style={{ marginBottom: "18px" }}>
                <label
                  htmlFor="contact-phone"
                  style={{ display: "block", marginBottom: "7px" }}
                >
                  Phone Number *
                </label>

                <input
                  id="contact-phone"
                  type="tel"
                  placeholder="Enter your phone number"
                  value={contactForm.phone}
                  onChange={(event) =>
                    setContactForm((previous) => ({
                      ...previous,
                      phone: event.target.value,
                    }))
                  }
                  maxLength={20}
                  required
                  disabled={isSubmittingContact}
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-color, #ddd)",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div style={{ marginBottom: "18px" }}>
                <label
                  htmlFor="contact-email"
                  style={{ display: "block", marginBottom: "7px" }}
                >
                  Email Address (Optional)
                </label>

                <input
                  id="contact-email"
                  type="email"
                  placeholder="Enter your email address"
                  value={contactForm.email}
                  onChange={(event) =>
                    setContactForm((previous) => ({
                      ...previous,
                      email: event.target.value,
                    }))
                  }
                  maxLength={254}
                  disabled={isSubmittingContact}
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-color, #ddd)",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div style={{ marginBottom: "18px" }}>
                <label
                  htmlFor="contact-subject"
                  style={{ display: "block", marginBottom: "7px" }}
                >
                  Subject *
                </label>

                <input
                  id="contact-subject"
                  type="text"
                  placeholder="What is your enquiry about?"
                  value={contactForm.subject}
                  onChange={(event) =>
                    setContactForm((previous) => ({
                      ...previous,
                      subject: event.target.value,
                    }))
                  }
                  maxLength={150}
                  required
                  disabled={isSubmittingContact}
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-color, #ddd)",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div style={{ marginBottom: "22px" }}>
                <label
                  htmlFor="contact-message"
                  style={{ display: "block", marginBottom: "7px" }}
                >
                  Message / Description *
                </label>

                <textarea
                  id="contact-message"
                  placeholder="Describe your requirements or enquiry..."
                  value={contactForm.message}
                  onChange={(event) =>
                    setContactForm((previous) => ({
                      ...previous,
                      message: event.target.value,
                    }))
                  }
                  rows={5}
                  maxLength={3000}
                  required
                  disabled={isSubmittingContact}
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-color, #ddd)",
                    boxSizing: "border-box",
                    resize: "vertical",
                    fontFamily: "inherit",
                  }}
                />
              </div>

              {contactFormMessage && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    padding: "12px",
                    marginBottom: "18px",
                    borderRadius: "8px",
                    background:
                      contactFormMessageType === "success"
                        ? "#e8f7ed"
                        : "#fdecec",
                    color:
                      contactFormMessageType === "success"
                        ? "#176b35"
                        : "#a12626",
                    fontSize: "14px",
                  }}
                >
                  {contactFormMessage}
                </div>
              )}

              <button
                type="submit"
                className="primary-button"
                disabled={isSubmittingContact}
                style={{
                  width: "100%",
                  opacity: isSubmittingContact ? 0.7 : 1,
                  cursor: isSubmittingContact ? "not-allowed" : "pointer",
                }}
              >
                {isSubmittingContact
                  ? "Submitting..."
                  : "Submit Enquiry"}
              </button>
            </form>
          </div>
        </section>
      </main>

      {/* FOOTER — NAVIGATION LINKS REMOVED */}
      <footer className="footer">
        <div className="footer-brand">
          <div className="brand-logo">BH</div>

          <div>
            <h3>BH COLLECTIONS</h3>
            <span>TAILORING & EMBROIDERY</span>
          </div>
        </div>

        <p>
          © {new Date().getFullYear()} BH COLLECTIONS.
          All rights reserved.
        </p>
      </footer>

      {/* BACK TO TOP */}
      <button
        type="button"
        className="home-back-to-top"
        onClick={() => navigateHomeSection(null, "home")}
        aria-label="Back to home"
        title="Back to home"
      >
        ↑
      </button>

      {/* IMAGE PREVIEW */}
      {homepageImagePreview && (
        <div
          className="home-image-preview-overlay"
          onClick={() => setHomepageImagePreview("")}
          role="presentation"
        >
          <button
            type="button"
            className="home-image-preview-close"
            onClick={() => setHomepageImagePreview("")}
            aria-label="Close image preview"
          >
            ×
          </button>

          <img
            src={homepageImagePreview}
            alt="Full-size preview"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}

      {/* AUTHENTICATION */}
      {showAuth && (
        <Auth onClose={() => setShowAuth(false)} />
      )}
    </div>
  );
}

export default App;
