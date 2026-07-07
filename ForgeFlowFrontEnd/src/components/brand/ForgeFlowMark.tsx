import { useId } from 'react';
import './ForgeFlowMark.css';

export type ForgeFlowMarkProps = {
  size?: number;
  className?: string;
  animated?: boolean;
  showBackground?: boolean;
};

export const ForgeFlowMark = ({
  size = 128,                                                                                                                                                                                                                             
  className = '',
  animated = true,
  showBackground = false,
}: ForgeFlowMarkProps) => {
  const idPrefix = `forgeflow-${useId().replaceAll(':', '')}`;
  const backgroundGradientId = `${idPrefix}-background`;
  const anvilGradientId = `${idPrefix}-anvil`;
  const metalGradientId = `${idPrefix}-metal`;
  const handleGradientId = `${idPrefix}-handle`;
  const flowGradientId = `${idPrefix}-flow`;
  const softGlowId = `${idPrefix}-soft-glow`;
  const smokeGlowId = `${idPrefix}-smoke-glow`;
  const wrapperClassName = [
    'forgeflow-mark',
    animated ? 'forgeflow-mark--animated' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={wrapperClassName}
      style={{ width: size, height: size }}
      aria-label="ForgeFlow logo mark"
      role="img"
    >
      <svg
        viewBox="0 0 128 128"
        width="100%"
        height="100%"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={backgroundGradientId} x1="14" y1="8" x2="112" y2="122" gradientUnits="userSpaceOnUse">
            <stop stopColor="#162438" />
            <stop offset="0.58" stopColor="#111d2d" />
            <stop offset="1" stopColor="#0b1422" />
          </linearGradient>
          <linearGradient id={anvilGradientId} x1="38" y1="58" x2="72" y2="102" gradientUnits="userSpaceOnUse">
            <stop stopColor="#64748b" />
            <stop offset="0.48" stopColor="#475569" />
            <stop offset="1" stopColor="#293548" />
          </linearGradient>
          <linearGradient id={metalGradientId} x1="78" y1="43" x2="98" y2="59" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8492a6" />
            <stop offset="0.5" stopColor="#5f6e82" />
            <stop offset="1" stopColor="#3c485b" />
          </linearGradient>
          <linearGradient id={handleGradientId} x1="85" y1="54" x2="92" y2="96" gradientUnits="userSpaceOnUse">
            <stop stopColor="#a8663b" />
            <stop offset="0.55" stopColor="#825032" />
            <stop offset="1" stopColor="#5e3827" />
          </linearGradient>
          <linearGradient id={flowGradientId} x1="58" y1="19" x2="63" y2="65" gradientUnits="userSpaceOnUse">
            <stop stopColor="#38bdf8" />
            <stop offset="0.45" stopColor="#22d3ee" />
            <stop offset="0.78" stopColor="#f59e0b" />
            <stop offset="1" stopColor="#fb6a2a" />
          </linearGradient>
          <filter id={softGlowId} x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="8" />
          </filter>
          <filter id={smokeGlowId} x="-100%" y="-50%" width="300%" height="200%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {showBackground ? (
          <rect className="forgeflow-mark__background" width="128" height="128" rx="22" fill={`url(#${backgroundGradientId})`} />
        ) : null}

        <ellipse cx="65" cy="79" rx="38" ry="27" fill="#f97316" opacity="0.2" filter={`url(#${softGlowId})`} />

        <g className="forgeflow-mark__flow" fill="none" strokeLinecap="round" filter={`url(#${smokeGlowId})`}>
          <path
            className="ff-flow-line"
            d="M58 60 C61 51 53 45 56 36 C58 29 64 26 63 19"
            stroke={`url(#${flowGradientId})`}
            strokeWidth="2.6"
          />
          <path
            className="ff-flow-line ff-flow-line-delay"
            d="M68 60 C65 52 72 47 69 39 C66 32 69 27 74 23"
            stroke={`url(#${flowGradientId})`}
            strokeWidth="2.2"
          />
        </g>

        <g className="forgeflow-mark__sparks" fill="#fb923c">
          <path className="ff-spark ff-spark-1" d="M42 42 L44 36 L46 42 L44 44 Z" />
          <path className="ff-spark ff-spark-2" d="M78 35 L80 30 L82 35 L80 37 Z" />
        </g>

        <g className="forgeflow-mark__anvil" stroke="#8795aa" strokeLinejoin="round">
          <path
            d="M32 63 L43 55 H78 L87 61 L78 68 H39 Z"
            fill="#718096"
            strokeWidth="1.4"
          />
          <path
            d="M39 67 H77 L80 84 L86 94 H31 L36 83 Z"
            fill={`url(#${anvilGradientId})`}
            strokeWidth="1.5"
          />
          <path d="M31 94 H86 V101 H29 V96 Z" fill="#263447" stroke="#64748b" strokeWidth="1.5" />
          <path d="M39 67 H77" stroke="#aeb9c8" strokeWidth="1.2" opacity="0.8" />
        </g>

        <g className="forgeflow-mark__hammer" transform="rotate(28 88 74)" strokeLinejoin="round">
          <rect x="84" y="53" width="7" height="43" rx="3.5" fill={`url(#${handleGradientId})`} stroke="#6b422d" strokeWidth="1.2" />
          <rect x="84.8" y="51.5" width="5.4" height="10" rx="1.8" fill="#8d9aae" stroke="#aab4c2" strokeWidth="1.1" />
          <path
            d="M77 44 H96 L101 48 V55 L97 59 H77 L74 56 V47 Z"
            fill={`url(#${metalGradientId})`}
            stroke="#9aa8ba"
            strokeWidth="1.4"
          />
          <path d="M78 46 H95" stroke="#bac4d0" strokeWidth="1.2" opacity="0.65" />
        </g>
      </svg>
    </div>
  );
};
