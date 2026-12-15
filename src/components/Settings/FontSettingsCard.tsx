import { Icon } from "@iconify/react";
import { useTheme } from "../../contexts/ThemeContext";
import { FONT_OPTIONS } from "../../lib/fontSettings";

/** Settings → Font Style: preview each locally-bundled font, apply globally. */
const FontSettingsCard: React.FC = () => {
  const { fontStyle, setFontStyle } = useTheme();

  return (
    <section className="mt-6">
      <h2 className="flex items-center gap-2 px-1 text-sm font-bold text-gray-800 dark:text-gray-100">
        <Icon icon="mdi:format-font" className="text-primary_one" />
        Font Style
      </h2>
      <p className="px-1 pt-0.5 text-xs text-gray-500 dark:text-gray-400">
        Applies to the whole app (web + desktop) and is remembered on this
        device. Bengali text keeps a readable fallback in every style.
      </p>
      <div className="ds-card mt-3 grid gap-2 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
        {FONT_OPTIONS.map((option) => {
          const active = fontStyle === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setFontStyle(option.id)}
              className={`rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                active
                  ? "border-primary_one bg-primary_one/10 ring-1 ring-primary_one/40"
                  : "border-gray-200 hover:border-primary_one/40 dark:border-white/10"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span
                  className="text-base font-semibold text-gray-900 dark:text-white"
                  style={{ fontFamily: option.stack }}
                >
                  {option.label}
                </span>
                {active && (
                  <Icon icon="mdi:check-circle" className="text-primary_one" />
                )}
              </span>
              <span
                className="mt-1 block text-sm leading-snug text-gray-700 dark:text-gray-200"
                style={{ fontFamily: option.stack }}
              >
                Aa Bb Cc 123 — Weekly Review
                <span className="block text-xs text-gray-500 dark:text-gray-400">
                  বাংলায় পড়ুন · {option.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default FontSettingsCard;
