"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Prospect } from "@/lib/types";
import styles from "./page.module.css";

function ProspectCard({ prospect }: { prospect: Prospect }) {
  const [showEmail, setShowEmail] = useState(false);
  const [copied, setCopied] = useState(false);

  const badgeClass =
    prospect.score === "hot"
      ? styles.badgeHot
      : prospect.score === "warm"
        ? styles.badgeWarm
        : styles.badgeSkip;

  const cardClass =
    prospect.score === "hot"
      ? styles.cardHot
      : prospect.score === "warm"
        ? styles.cardWarm
        : styles.cardSkip;

  function handleCopy() {
    navigator.clipboard.writeText(prospect.draftEmail);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className={cardClass}>
      <div className={styles.cardHeader}>
        <span className={styles.cardName}>{prospect.name}</span>
        <span className={badgeClass}>{prospect.score}</span>
      </div>

      <p className={styles.cardAddress}>{prospect.address}</p>

      {prospect.rating !== null && (
        <p className={styles.cardRating}>
          {"★".repeat(Math.round(prospect.rating))} {prospect.rating}/5
        </p>
      )}

      {prospect.website && (
        <p className={styles.cardWebsite}>
          <a href={prospect.website} target="_blank" rel="noopener noreferrer">
            {prospect.website}
          </a>
        </p>
      )}

      <div className={styles.cardGap}>
        <strong>gap:</strong> {prospect.gap}
      </div>

      <button
        className={styles.emailToggle}
        onClick={() => setShowEmail(!showEmail)}
      >
        {showEmail ? "hide email" : "show draft email"}
      </button>

      {showEmail && (
        <div className={styles.emailSection}>
          <button
            className={copied ? styles.copied : styles.copyBtn}
            onClick={handleCopy}
          >
            {copied ? "copied!" : "copy"}
          </button>
          <p className={styles.emailText}>{prospect.draftEmail}</p>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const [businessType, setBusinessType] = useState("");
  const [suburb, setSuburb] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [prospects, setProspects] = useState<Prospect[] | null>(null);

  const supabase = createClient();

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    setProspects(null);

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessType, location: suburb }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Search failed");
      }

      setProspects(data.prospects);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    window.location.href = "/auth/login";
  }

  const hotCount = prospects?.filter((p) => p.score === "hot").length ?? 0;
  const warmCount = prospects?.filter((p) => p.score === "warm").length ?? 0;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.logo}>prospector_</span>
        <button className={styles.signOut} onClick={handleSignOut}>
          sign out
        </button>
      </header>

      <section className={styles.searchSection}>
        <h2 className={styles.searchTitle}>search for prospects</h2>
        <form className={styles.searchForm} onSubmit={handleSearch}>
          <div className={styles.inputGroup}>
            <label>business type</label>
            <input
              type="text"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              placeholder="e.g. plumber, dentist, cafe"
              required
              maxLength={50}
            />
          </div>
          <div className={styles.inputGroup}>
            <label>suburb / location</label>
            <input
              type="text"
              value={suburb}
              onChange={(e) => setSuburb(e.target.value)}
              placeholder="e.g. Bondi, Richmond"
              required
              maxLength={50}
            />
          </div>
          <button
            className={styles.searchBtn}
            type="submit"
            disabled={loading}
          >
            {loading ? "searching..." : "search"}
          </button>
        </form>
        {error && <p className={styles.error}>{error}</p>}
      </section>

      {loading && (
        <div className={styles.loading}>
          <span className={styles.spinner}>●</span> analysing businesses...
          this may take a minute
        </div>
      )}

      {prospects && (
        <section className={styles.results}>
          <p className={styles.resultsSummary}>
            {prospects.length} results — {hotCount} hot, {warmCount} warm
          </p>
          {prospects.map((prospect, i) => (
            <ProspectCard key={i} prospect={prospect} />
          ))}
        </section>
      )}
    </div>
  );
}
