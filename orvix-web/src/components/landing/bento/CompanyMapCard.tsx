"use client";

import { BentoCard } from "./BentoCard";

// One simulated company's services, as defined in the product's company world.
const NODES = {
  gateway: { x: 14, y: 78, w: 86, label: "API Gateway" },
  checkout: { x: 134, y: 78, w: 92, label: "Checkout API" },
  payment: { x: 262, y: 30, w: 104, label: "Payment Service" },
  notify: { x: 262, y: 126, w: 114, label: "Notification Service" },
  stripe: { x: 404, y: 30, w: 72, label: "Stripe API" },
} as const;
const H = 30;

type Key = keyof typeof NODES;
const EDGES: [Key, Key][] = [
  ["gateway", "checkout"],
  ["checkout", "payment"],
  ["checkout", "notify"],
  ["payment", "stripe"],
];

const right = (k: Key) => ({ x: NODES[k].x + NODES[k].w, y: NODES[k].y + H / 2 });
const left = (k: Key) => ({ x: NODES[k].x, y: NODES[k].y + H / 2 });

function Illustration() {
  return (
    <div className="mx-auto w-full max-w-[560px]">
      <svg viewBox="0 0 490 172" className="w-full" role="img">
        {EDGES.map(([a, b]) => {
          const p = right(a);
          const q = left(b);
          return <line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#2e333d" strokeWidth="1" />;
        })}
        {EDGES.map(([a, b]) => {
          const p = right(a);
          return <circle key={`dot-${a}-${b}`} data-dot data-to={`${left(b).x},${left(b).y}`} cx={p.x} cy={p.y} r="2.5" fill="#266df0" opacity="0" />;
        })}
        {(Object.keys(NODES) as Key[]).map((key) => {
          const n = NODES[key];
          return (
            <g key={key}>
              <rect x={n.x} y={n.y} width={n.w} height={H} rx="8" fill="#1d2027" stroke="#262a33" />
              {key === "payment" && (
                <rect data-hot x={n.x} y={n.y} width={n.w} height={H} rx="8" fill="rgba(245,165,36,0.08)" stroke="#f5a524" opacity="0" />
              )}
              <text x={n.x + n.w / 2} y={n.y + H / 2 + 0.5} fill="#e8ebf0" fontSize="10.5" textAnchor="middle" dominantBaseline="middle">
                {n.label}
              </text>
            </g>
          );
        })}
        <text data-hot-label x={NODES.payment.x + NODES.payment.w / 2} y={NODES.payment.y - 9} fill="#f5a524" fontSize="10" textAnchor="middle" opacity="0">
          p95 3.85s
        </text>
      </svg>
    </div>
  );
}

export function CompanyMapCard({ className }: { className?: string }) {
  return (
    <BentoCard
      className={className}
      title="Systems with real architecture"
      description="Every simulated company has services, owners and dependencies, so incidents have a blast radius and decisions have consequences."
      illustration={<Illustration />}
      buildTimeline={(tl, q) => {
        q("[data-dot]").forEach((dot, i) => {
          const [x, y] = ((dot as SVGElement).dataset.to ?? "0,0").split(",").map(Number);
          const from = { cx: Number(dot.getAttribute("cx")), cy: Number(dot.getAttribute("cy")) };
          const at = [0, 0.35, 0.35, 0.7][i] ?? 0;
          tl.set(dot, { attr: from }, at)
            .to(dot, { opacity: 1, duration: 0.1 }, at)
            .to(dot, { attr: { cx: x, cy: y }, duration: 0.4, ease: "power1.inOut" }, at)
            .to(dot, { opacity: 0, duration: 0.1 }, at + 0.35);
        });
        tl.to(q("[data-hot]"), { opacity: 1, duration: 0.3 }, 1.1).to(q("[data-hot-label]"), { opacity: 1, duration: 0.3 }, 1.15);
      }}
    />
  );
}
