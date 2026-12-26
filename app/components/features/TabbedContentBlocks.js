"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  ArrowRight,
  Layers,
  Layout,
  Target,
  Compass,
  Sparkles,
  Workflow,
  Fingerprint,
} from "lucide-react";

const ICONS = [
  Target,
  Layers,
  Layout,
  Compass,
  Sparkles,
  Workflow,
  Fingerprint,
];

// # The page supplies its existing authentication flow for the exploration CTA.
// FeatureClient keys this component by module so switching modules resets the
// selected block rather than carrying an index into a shorter block collection.
export default function TabbedContentBlocks({
  blocks,
  onExplore,
  exploreLabel = "Explore solution",
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (!blocks || blocks.length === 0) return null;

  const toParagraphs = (block) =>
    block.body.split("\n\n").filter((p) => p.trim() !== "");

  return (
    <section className="py-24 bg-white border-y border-brandDeep/5">
      <div className="max-w-7xl mx-auto px-6">
        {/* Tabs Row */}
        <div
          role="tablist"
          className="flex flex-wrap items-center justify-center gap-2 mb-12"
        >
          {blocks.map((block, idx) => {
            const isActive = activeIndex === idx;
            return (
              <button
                key={idx}
                id={`content-tab-${idx}`}
                role="tab"
                aria-selected={isActive}
                aria-controls={`content-tab-panel-${idx}`}
                onClick={() => setActiveIndex(idx)}
                className={`relative px-5 py-2.5 rounded-full text-sm font-bold transition-all ${
                  isActive
                    ? "text-brandDeep"
                    : "text-brandInk/60 hover:text-brandDeep hover:bg-slate-50 border border-transparent hover:border-slate-200"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeContentTab"
                    className="absolute inset-0 border-2 border-brandCyan rounded-full bg-white shadow-sm"
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                )}
                <span className="relative z-10">{block.h2}</span>
              </button>
            );
          })}
        </div>

        {/* Content Container (ClickUp Style) */}
        <div className="bg-slate-50 border border-slate-200 rounded-[2.5rem] p-8 md:p-12 lg:p-16 relative overflow-hidden min-h-[500px]">
          {/* Every panel is server-rendered so all tab copy is crawlable;
              inactive panels use the hidden attribute and only the active
              one animates in. */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeIndex}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              id={`content-tab-panel-${activeIndex}`}
              role="tabpanel"
              aria-labelledby={`content-tab-${activeIndex}`}
              className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center relative z-10"
            >
              <PanelContent
                block={blocks[activeIndex]}
                paragraphs={toParagraphs(blocks[activeIndex])}
                onExplore={onExplore}
                exploreLabel={exploreLabel}
                animate
              />
            </motion.div>
          </AnimatePresence>
          {blocks.map((block, idx) =>
            idx === activeIndex ? null : (
              <div
                key={idx}
                id={`content-tab-panel-${idx}`}
                role="tabpanel"
                aria-labelledby={`content-tab-${idx}`}
                hidden
              >
                <PanelContent
                  block={block}
                  paragraphs={toParagraphs(block)}
                  onExplore={onExplore}
                  exploreLabel={exploreLabel}
                />
              </div>
            ),
          )}
        </div>
      </div>
    </section>
  );
}

/** One tab panel's heading, CTA and paragraph cards. */
function PanelContent({ block, paragraphs, onExplore, exploreLabel, animate = false }) {
  const Card = animate ? motion.div : "div";
  return (
    <>
      {/* Left Side */}
      <div>
        <h3 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-brandDeep mb-12 tracking-tight leading-tight">
          {block.h2}
        </h3>

        <button
          onClick={onExplore}
          className="px-6 py-3.5 bg-brandDeep text-white rounded-xl text-sm font-bold shadow-lg hover:shadow-xl transition-all flex items-center gap-2 group"
        >
          {exploreLabel}{" "}
          <ArrowRight
            size={16}
            className="group-hover:translate-x-1 transition-transform"
          />
        </button>
      </div>

      {/* Right Side Stacked Cards */}
      <div className="flex flex-col gap-4">
        {paragraphs.map((p, idx) => {
          const Icon = ICONS[idx % ICONS.length];
          const motionProps = animate
            ? {
                initial: { opacity: 0, x: 20 },
                animate: { opacity: 1, x: 0 },
                transition: { delay: 0.1 + idx * 0.1 },
              }
            : {};
          return (
            <Card
              {...motionProps}
              key={idx}
              className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex items-start gap-4 hover:shadow-md hover:border-brandCyan/30 transition-all group"
            >
              <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100 group-hover:bg-brandCyan/10 transition-colors">
                <Icon size={18} className="text-brandBlue" />
              </div>
              <p className="text-sm font-medium text-brandInk/80 leading-relaxed mt-1">
                {p}
              </p>
            </Card>
          );
        })}
      </div>
    </>
  );
}
