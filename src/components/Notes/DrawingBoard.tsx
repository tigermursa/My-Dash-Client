import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { DrawingData, DrawingElement } from "../../types/NoteTypes";
import ConfirmModal from "../Ui/ConfirmModal";

/** Logical canvas size. Strokes are stored in these coordinates and scaled
 *  to whatever size the board is displayed at, so drawings survive resizes
 *  and different screens without distortion. */
export const BOARD_WIDTH = 1200;
export const BOARD_HEIGHT = 800;
const PAPER = "#fffdf5";

const PALETTE = [
  "#111827",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#0ea5e9",
  "#6366f1",
  "#ec4899",
  "#ffffff",
];

type Tool = "pen" | "eraser" | "line" | "rect" | "circle" | "arrow" | "text";

const TOOLS: { id: Tool; icon: string; label: string }[] = [
  { id: "pen", icon: "mdi:pencil", label: "Pen" },
  { id: "eraser", icon: "mdi:eraser", label: "Eraser" },
  { id: "line", icon: "mdi:minus", label: "Line" },
  { id: "rect", icon: "mdi:rectangle-outline", label: "Rectangle" },
  { id: "circle", icon: "mdi:circle-outline", label: "Circle" },
  { id: "arrow", icon: "mdi:arrow-right-thin", label: "Arrow" },
  { id: "text", icon: "mdi:format-text", label: "Text" },
];

const round = (n: number) => Math.round(n * 10) / 10;

const drawElement = (
  ctx: CanvasRenderingContext2D,
  el: DrawingElement,
) => {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  switch (el.type) {
    case "stroke": {
      if (el.points.length === 0) break;
      ctx.strokeStyle = el.erase ? PAPER : el.color;
      ctx.lineWidth = el.erase ? el.width * 3 : el.width;
      ctx.beginPath();
      ctx.moveTo(el.points[0][0], el.points[0][1]);
      if (el.points.length === 1) ctx.lineTo(el.points[0][0], el.points[0][1]);
      for (let i = 1; i < el.points.length; i++)
        ctx.lineTo(el.points[i][0], el.points[i][1]);
      ctx.stroke();
      break;
    }
    case "line":
    case "rect":
    case "circle":
    case "arrow": {
      ctx.strokeStyle = el.color;
      ctx.lineWidth = el.width;
      ctx.beginPath();
      if (el.type === "line") {
        ctx.moveTo(el.x1, el.y1);
        ctx.lineTo(el.x2, el.y2);
      } else if (el.type === "rect") {
        ctx.strokeRect(el.x1, el.y1, el.x2 - el.x1, el.y2 - el.y1);
        break;
      } else if (el.type === "circle") {
        ctx.ellipse(
          (el.x1 + el.x2) / 2,
          (el.y1 + el.y2) / 2,
          Math.abs(el.x2 - el.x1) / 2,
          Math.abs(el.y2 - el.y1) / 2,
          0,
          0,
          Math.PI * 2,
        );
      } else {
        ctx.moveTo(el.x1, el.y1);
        ctx.lineTo(el.x2, el.y2);
        const angle = Math.atan2(el.y2 - el.y1, el.x2 - el.x1);
        const head = Math.max(14, el.width * 4);
        ctx.moveTo(el.x2, el.y2);
        ctx.lineTo(
          el.x2 - head * Math.cos(angle - Math.PI / 6),
          el.y2 - head * Math.sin(angle - Math.PI / 6),
        );
        ctx.moveTo(el.x2, el.y2);
        ctx.lineTo(
          el.x2 - head * Math.cos(angle + Math.PI / 6),
          el.y2 - head * Math.sin(angle + Math.PI / 6),
        );
      }
      ctx.stroke();
      break;
    }
    case "text": {
      ctx.fillStyle = el.color;
      ctx.font = `600 ${Math.min(64, Math.max(16, el.width * 5))}px Inter, sans-serif`;
      ctx.textBaseline = "top";
      ctx.fillText(el.text, el.x, el.y);
      break;
    }
  }
  ctx.restore();
};

interface DrawingBoardProps {
  value: DrawingData;
  onChange: (drawing: DrawingData) => void;
}

/**
 * Freehand drawing board (mouse/touch/stylus via Pointer Events).
 * Persists editable vector elements; `onChange` fires only when a stroke or
 * shape is committed (pointerup / undo / redo / clear) — never per movement.
 * Mount with a per-note `key` so undo history resets between notes.
 */
const DrawingBoard: React.FC<DrawingBoardProps> = ({ value, onChange }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#111827");
  const [width, setWidth] = useState(4);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [showClear, setShowClear] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [textDraft, setTextDraft] = useState<{
    x: number;
    y: number;
    text: string;
    /** Index of the existing text element being edited, or null for new text. */
    editIndex: number | null;
  } | null>(null);
  // Ref mirror so blur/Escape/Enter handlers always see the live draft and
  // cannot double-commit or resurrect a cancelled draft.
  const textDraftRef = useRef(textDraft);
  textDraftRef.current = textDraft;

  const elements = value.elements;
  const elementsRef = useRef(elements);
  elementsRef.current = elements;

  const pastRef = useRef<DrawingElement[][]>([]);
  const futureRef = useRef<DrawingElement[][]>([]);
  const currentRef = useRef<DrawingElement | null>(null);
  const startRef = useRef<[number, number] | null>(null);
  const drawingRef = useRef(false);
  const scaleRef = useRef(1);

  const renderAll = useCallback(
    (preview?: DrawingElement | null) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      const scale = scaleRef.current;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      // Paper (constant in both themes so every ink color stays visible)
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
      // Subtle dot grid
      ctx.fillStyle = "rgba(17, 24, 39, 0.08)";
      for (let x = 20; x < BOARD_WIDTH; x += 40)
        for (let y = 20; y < BOARD_HEIGHT; y += 40) {
          ctx.beginPath();
          ctx.arc(x, y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      for (const el of elementsRef.current) drawElement(ctx, el);
      if (preview) drawElement(ctx, preview);
    },
    [],
  );

  // Fit canvas backing store to displayed size (DPR-aware), then redraw.
  useEffect(() => {
    const board = boardRef.current;
    const canvas = canvasRef.current;
    if (!board || !canvas) return;
    const resize = () => {
      const rect = board.getBoundingClientRect();
      if (rect.width === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      scaleRef.current = (rect.width * dpr) / BOARD_WIDTH;
      renderAll(currentRef.current);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(board);
    return () => observer.disconnect();
  }, [renderAll]);

  useEffect(() => {
    renderAll(currentRef.current);
  }, [elements, renderAll]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const commit = useCallback(
    (next: DrawingElement[]) => {
      pastRef.current.push(elementsRef.current);
      if (pastRef.current.length > 100) pastRef.current.shift();
      futureRef.current = [];
      setCanUndo(true);
      setCanRedo(false);
      onChange({ version: 1, elements: next });
    },
    [onChange],
  );

  const undo = useCallback(() => {
    const prev = pastRef.current.pop();
    if (!prev) return;
    futureRef.current.push(elementsRef.current);
    setCanRedo(true);
    setCanUndo(pastRef.current.length > 0);
    onChange({ version: 1, elements: prev });
  }, [onChange]);

  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(elementsRef.current);
    setCanUndo(true);
    setCanRedo(futureRef.current.length > 0);
    onChange({ version: 1, elements: next });
  }, [onChange]);

  const toLogical = (e: React.PointerEvent): [number, number] => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return [
      round(((e.clientX - rect.left) / rect.width) * BOARD_WIDTH),
      round(((e.clientY - rect.top) / rect.height) * BOARD_HEIGHT),
    ];
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (textDraftRef.current) return;
    const pos = toLogical(e);
    if (tool === "text") {
      // Prevent the default mousedown focus change: without this, focus
      // falls to the tabIndex=0 wrapper div right after the input mounts,
      // blurring (and instantly discarding) it before the user can type.
      e.preventDefault();
      // Clicking an existing text element edits it in place.
      const els = elementsRef.current;
      for (let i = els.length - 1; i >= 0; i--) {
        const el = els[i];
        if (el.type !== "text") continue;
        const fontPx = Math.min(64, Math.max(16, el.width * 5));
        const w = Math.max(24, el.text.length * fontPx * 0.62);
        if (
          pos[0] >= el.x - 6 &&
          pos[0] <= el.x + w + 6 &&
          pos[1] >= el.y - 6 &&
          pos[1] <= el.y + fontPx + 8
        ) {
          setColor(el.color);
          setTextDraft({ x: el.x, y: el.y, text: el.text, editIndex: i });
          return;
        }
      }
      setTextDraft({ x: pos[0], y: pos[1], text: "", editIndex: null });
      return;
    }
    canvasRef.current?.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    startRef.current = pos;
    if (tool === "pen" || tool === "eraser") {
      currentRef.current = {
        type: "stroke",
        color,
        width,
        ...(tool === "eraser" ? { erase: true } : {}),
        points: [pos],
      };
    } else {
      currentRef.current = {
        type: tool,
        color,
        width,
        x1: pos[0],
        y1: pos[1],
        x2: pos[0],
        y2: pos[1],
      } as DrawingElement;
    }
    renderAll(currentRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drawingRef.current || !currentRef.current) return;
    const pos = toLogical(e);
    const current = currentRef.current;
    if (current.type === "stroke") {
      const last = current.points[current.points.length - 1];
      if (Math.hypot(pos[0] - last[0], pos[1] - last[1]) < 1.5) return;
      current.points.push(pos);
      // Incremental redraw of just the new segment (no full-board redraw).
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx && canvas) {
        const scale = scaleRef.current;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.save();
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.strokeStyle = current.erase ? PAPER : current.color;
        ctx.lineWidth = current.erase ? current.width * 3 : current.width;
        ctx.beginPath();
        ctx.moveTo(last[0], last[1]);
        ctx.lineTo(pos[0], pos[1]);
        ctx.stroke();
        ctx.restore();
      }
    } else if (current.type !== "text") {
      current.x2 = pos[0];
      current.y2 = pos[1];
      renderAll(current);
    }
  };

  const handlePointerUp = () => {
    if (!drawingRef.current || !currentRef.current) return;
    drawingRef.current = false;
    const finished = currentRef.current;
    currentRef.current = null;
    startRef.current = null;
    const isEmptyStroke =
      finished.type === "stroke" && finished.points.length === 0;
    const isEmptyShape =
      (finished.type === "line" ||
        finished.type === "rect" ||
        finished.type === "circle" ||
        finished.type === "arrow") &&
      finished.x1 === finished.x2 &&
      finished.y1 === finished.y2;
    if (isEmptyStroke || isEmptyShape) {
      renderAll();
      return;
    }
    commit([...elementsRef.current, finished]);
  };

  const commitText = () => {
    const draft = textDraftRef.current;
    // Clear first: a following blur (after Enter) must not commit twice,
    // and a cancelled (Escape) draft must never commit on blur.
    textDraftRef.current = null;
    setTextDraft(null);
    if (!draft) return;
    const text = draft.text.trim().slice(0, 200);
    const els = elementsRef.current;
    if (draft.editIndex !== null && els[draft.editIndex]) {
      if (!text) {
        // Editing down to empty removes the element.
        commit(els.filter((_, i) => i !== draft.editIndex));
      } else {
        commit(
          els.map((el, i) =>
            i === draft.editIndex
              ? { ...el, color, width, x: draft.x, y: draft.y, text }
              : el,
          ),
        );
      }
      return;
    }
    if (text) {
      commit([
        ...els,
        { type: "text", color, width, x: draft.x, y: draft.y, text },
      ]);
    }
  };

  const cancelText = () => {
    textDraftRef.current = null;
    setTextDraft(null);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    } else {
      wrapRef.current?.requestFullscreen().catch(() => undefined);
    }
  };

  const downloadPng = () => {
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "drawing.png";
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  const btnClass = (active: boolean) =>
    `rounded-lg p-2 transition ${
      active
        ? "bg-primary_one text-[color:var(--primary-contrast)] shadow-sm"
        : "text-gray-600 hover:bg-primary_one/10 hover:text-primary_one dark:text-gray-300"
    }`;

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      className="flex flex-col gap-2 outline-none [&:fullscreen]:bg-[#fffdf5] [&:fullscreen]:p-4 dark:[&:fullscreen]:bg-gray-950"
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        }
      }}
    >
      {/* Toolbar */}
      <div className="ds-shell-border flex flex-wrap items-center gap-1 rounded-2xl border bg-white/80 px-2 py-1.5 backdrop-blur dark:bg-gray-900/70">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            title={t.label}
            aria-label={t.label}
            onClick={() => setTool(t.id)}
            className={btnClass(tool === t.id)}
          >
            <Icon icon={t.icon} className="text-xl" />
          </button>
        ))}

        <span className="mx-1 hidden h-6 w-px bg-gray-200 dark:bg-gray-700 sm:block" />

        <label className="flex items-center gap-1.5 px-1" title="Brush size">
          <Icon icon="mdi:brush" className="text-lg text-gray-500" />
          <input
            type="range"
            min={1}
            max={30}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="w-20 accent-primary_one sm:w-24"
            aria-label="Brush size"
          />
          <span className="w-6 text-xs text-gray-500">{width}px</span>
        </label>

        <span className="mx-1 hidden h-6 w-px bg-gray-200 dark:bg-gray-700 sm:block" />

        <div className="flex items-center gap-1 px-1" aria-label="Ink color">
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              aria-label={`Color ${c}`}
              onClick={() => setColor(c)}
              className={`h-6 w-6 rounded-full border transition ${
                color === c
                  ? "ring-2 ring-primary_one ring-offset-1 dark:ring-offset-gray-900"
                  : "border-gray-300 hover:scale-110"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-7 w-8 cursor-pointer rounded border border-gray-300 bg-transparent"
            title="Custom color"
            aria-label="Custom color"
          />
        </div>

        <span className="mx-1 hidden h-6 w-px bg-gray-200 dark:bg-gray-700 sm:block" />

        <button
          type="button"
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          disabled={!canUndo}
          onClick={undo}
          className="rounded-lg p-2 text-gray-600 transition hover:bg-primary_one/10 hover:text-primary_one disabled:opacity-30 dark:text-gray-300"
        >
          <Icon icon="mdi:undo" className="text-xl" />
        </button>
        <button
          type="button"
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
          disabled={!canRedo}
          onClick={redo}
          className="rounded-lg p-2 text-gray-600 transition hover:bg-primary_one/10 hover:text-primary_one disabled:opacity-30 dark:text-gray-300"
        >
          <Icon icon="mdi:redo" className="text-xl" />
        </button>
        <button
          type="button"
          title="Clear board"
          aria-label="Clear board"
          onClick={() => setShowClear(true)}
          disabled={elements.length === 0}
          className="rounded-lg p-2 text-gray-600 transition hover:bg-neutral-500/10 hover:text-neutral-500 disabled:opacity-30 dark:text-gray-300"
        >
          <Icon icon="mdi:delete-sweep-outline" className="text-xl" />
        </button>
        <button
          type="button"
          title="Download PNG"
          aria-label="Download PNG"
          onClick={downloadPng}
          className="rounded-lg p-2 text-gray-600 transition hover:bg-primary_one/10 hover:text-primary_one dark:text-gray-300"
        >
          <Icon icon="mdi:download" className="text-xl" />
        </button>
        <button
          type="button"
          title={isFullscreen ? "Exit full screen" : "Full screen"}
          aria-label="Toggle full screen"
          onClick={toggleFullscreen}
          className="rounded-lg p-2 text-gray-600 transition hover:bg-primary_one/10 hover:text-primary_one dark:text-gray-300"
        >
          <Icon
            icon={isFullscreen ? "mdi:fullscreen-exit" : "mdi:fullscreen"}
            className="text-xl"
          />
        </button>
      </div>

      {/* Board */}
      <div
        ref={boardRef}
        className="ds-shell-border relative mx-auto w-full overflow-hidden rounded-2xl border shadow-inner"
        style={{
          aspectRatio: `${BOARD_WIDTH} / ${BOARD_HEIGHT}`,
          ...(isFullscreen
            ? { width: "min(100%, calc((100vh - 150px) * 1.5))" }
            : {}),
        }}
      >
        <canvas
          ref={canvasRef}
          className="h-full w-full touch-none"
          style={{
            cursor:
              tool === "text" ? "text" : tool === "eraser" ? "cell" : "crosshair",
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
        />
        {textDraft && (
          <input
            autoFocus
            value={textDraft.text}
            onChange={(e) => setTextDraft({ ...textDraft, text: e.target.value })}
            onBlur={commitText}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitText();
              if (e.key === "Escape") cancelText();
              e.stopPropagation();
            }}
            placeholder="Type text, Enter to place"
            className="absolute z-10 min-w-40 rounded-lg border border-primary_one bg-white/95 px-2 py-1 text-sm text-gray-900 shadow"
            style={{
              left: `${(textDraft.x / BOARD_WIDTH) * 100}%`,
              top: `${(textDraft.y / BOARD_HEIGHT) * 100}%`,
            }}
          />
        )}
      </div>

      {showClear && (
        <ConfirmModal
          title="Clear this board?"
          message="All drawing on this note will be removed. You can undo right after clearing."
          confirmLabel="Clear"
          onCancel={() => setShowClear(false)}
          onConfirm={() => {
            setShowClear(false);
            commit([]);
          }}
        />
      )}
    </div>
  );
};

export default DrawingBoard;
