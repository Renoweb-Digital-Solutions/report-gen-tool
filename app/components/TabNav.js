"use client";

import styles from "./TabNav.module.css";
import {
  BarChart,
  Globe,
  MapPin,
  Camera,
  Briefcase,
  UserCircle,
  Palette,
  Megaphone,
  MonitorSmartphone,
  Info,
  Sparkles,
} from "lucide-react";

const TABS = [
  // The conversational entry sits first; every existing form remains selectable.
  // This ID matches Dashboard's initial tab and its accessible tabpanel label.
  // Flair is the dashboard agent's display identity; retain the stable agent
  // tab ID so existing navigation, suspension and analytics rules stay intact.
  {
    id: "agent",
    label: "Flair",
    icon: Sparkles,
    desc: "Your Flawdits companion",
  },
  {
    id: "full",
    label: "Full Report",
    icon: BarChart,
    desc: "SEO, social & brand",
  },
  {
    id: "website",
    label: "Website Anatomy",
    icon: Globe,
    desc: "Performance & health",
  },
  {
    id: "gmb",
    label: "GMB Audit",
    icon: MapPin,
    desc: "Google Business Profile",
  },
  {
    id: "instagram",
    label: "Instagram Audit",
    icon: Camera,
    desc: "Post & engagement analysis",
  },
  {
    id: "linkedin",
    label: "LinkedIn Audit",
    icon: Briefcase,
    desc: "Company page review",
  },
  {
    id: "linkedin_personal",
    label: "LinkedIn Personal",
    icon: UserCircle,
    desc: "Profile & personal posts",
  },
  {
    id: "visual",
    label: "Visual Brand Match",
    icon: Palette,
    desc: "Color & identity check",
  },
  {
    id: "ads",
    label: "Ads Audit",
    icon: Megaphone,
    desc: "Google & Meta Ads check",
  },
  {
    id: "ui-ux",
    label: "UI/UX Audit",
    icon: MonitorSmartphone,
    desc: "Design, UX & Core Metrics",
  },
];

export { TABS };

/**
 * # Dashboard-only audit navigation consumed by dashboard/page.js.
 * Preserve stable tab IDs, ARIA bindings and beta scope while keeping account
 * actions exclusively in Navbar's AccountMenu. The scoped style module modernizes
 * this sidebar without changing shared public navigation or mobile positioning.
 */
export default function TabNav({ activeTab, onTabChange }) {
  return (
    <nav
      className={`sidebar-nav ${styles.nav}`}
      role="tablist"
      aria-label="Report sections"
      aria-orientation="vertical"
    >
      <div className={styles.header}>
        <span className={styles.studioMark}>
          <Sparkles size={18} />
        </span>
        <div>
          <span className={styles.eyebrow}>YOUR WORKSPACE</span>
          <strong>Explore & audit</strong>
        </div>
      </div>
      <div className={styles.items}>
        {/* # Stable tab identities keep stored reports, AgentWorkspace visibility
            and analytics unchanged. Decorative icons never replace text labels. */}
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const beta = ["agent", "ads", "ui-ux"].includes(tab.id);
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`tabpanel-${tab.id}`}
              className={`${styles.tab} ${activeTab === tab.id ? styles.active : ""}`}
              data-agent={tab.id === "agent" ? "true" : undefined}
              onClick={() => onTabChange(tab.id)}
            >
              <span className={styles.icon} aria-hidden="true">
                <Icon size={19} strokeWidth={1.8} />
              </span>
              <span className={styles.text}>
                <span className={styles.label}>
                  {tab.label}
                  {beta && (
                    <span
                      className={styles.beta}
                      title={
                        tab.id === "agent"
                          ? "Flair is in beta. AI can make mistakes. Full Report is not available in Flair yet."
                          : "This pipeline is in development and might be unstable"
                      }
                    >
                      BETA <Info size={9} />
                    </span>
                  )}
                </span>
                <span className={styles.description}>{tab.desc}</span>
              </span>
              <span className={styles.selection} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      {/* # Passive workspace context replaces the removed Profile/Logout footer.
          Account navigation remains available in the persistent top-right menu. */}
      <div className={styles.footer}>
        <span className={styles.footerMark}>
          <LayersIcon />
        </span>
        <span>
          <strong>
            {TABS.filter((tab) => tab.id !== "agent").length} audit modules
          </strong>
          <small>A clearer digital perspective.</small>
        </span>
      </div>
    </nav>
  );
}

/** Render a small decorative brand motif without another interactive control. */
function LayersIcon() {
  return <BarChart size={16} strokeWidth={1.7} />;
}
