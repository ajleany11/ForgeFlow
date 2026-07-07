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
  const flowHighlightId = `${idPrefix}-flow-highlight`;
  const impactGradientId = `${idPrefix}-impact`;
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
          <linearGradient id={backgroundGradientId} x1="12" y1="8" x2="118" y2="122" gradientUnits="userSpaceOnUse">
            <stop stopColor="#121958" />
            <stop offset="0.58" stopColor="#0d123d" />
            <stop offset="1" stopColor="#070a24" />
          </linearGradient>
          <linearGradient id={anvilGradientId} x1="28" y1="82" x2="76" y2="121" gradientUnits="userSpaceOnUse">
            <stop stopColor="#63758b" />
            <stop offset="0.18" stopColor="#34465a" />
            <stop offset="0.66" stopColor="#263648" />
            <stop offset="1" stopColor="#121c2b" />
          </linearGradient>
          <linearGradient id={metalGradientId} x1="72" y1="57" x2="87" y2="83" gradientUnits="userSpaceOnUse">
            <stop stopColor="#e7eef7" />
            <stop offset="0.18" stopColor="#aab7c8" />
            <stop offset="0.56" stopColor="#6f7e91" />
            <stop offset="1" stopColor="#374558" />
          </linearGradient>
          <linearGradient id={handleGradientId} x1="82" y1="74" x2="120" y2="100" gradientUnits="userSpaceOnUse">
            <stop stopColor="#be7b42" />
            <stop offset="0.42" stopColor="#91562f" />
            <stop offset="1" stopColor="#60361f" />
          </linearGradient>
          <linearGradient id={flowGradientId} x1="48" y1="11" x2="74" y2="83" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8ff5ff" />
            <stop offset="0.24" stopColor="#33dbff" />
            <stop offset="0.6" stopColor="#18c9df" />
            <stop offset="1" stopColor="#0996c8" />
          </linearGradient>
          <linearGradient id={flowHighlightId} x1="54" y1="14" x2="71" y2="82" gradientUnits="userSpaceOnUse">
            <stop stopColor="#ffffff" stopOpacity="0.92" />
            <stop offset="0.44" stopColor="#b9f7ff" stopOpacity="0.72" />
            <stop offset="1" stopColor="#4dd9f3" stopOpacity="0.24" />
          </linearGradient>
          <radialGradient id={impactGradientId} cx="0" cy="0" r="1" gradientTransform="translate(62 87) rotate(90) scale(18 24)" gradientUnits="userSpaceOnUse">
            <stop stopColor="#fff7c2" />
            <stop offset="0.22" stopColor="#facc15" />
            <stop offset="0.46" stopColor="#fb923c" stopOpacity="0.76" />
            <stop offset="1" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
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

        <ellipse cx="62" cy="91" rx="35" ry="20" fill="#f97316" opacity="0.2" filter={`url(#${softGlowId})`} />

        <g className="forgeflow-mark__flow" filter={`url(#${smokeGlowId})`}>
          <path
            className="ff-water-body"
            d="M61 86 C49 75 48 65 57 55 C66 45 60 37 65 29 C68 23 74 19 80 16 C76 24 68 27 72 38 C77 51 68 60 60 69 C55 75 58 81 61 86 Z"
            fill={`url(#${flowGradientId})`}
            opacity="0.9"
          />
          <path
            className="ff-water-body ff-water-body-secondary"
            d="M52 84 C43 73 43 63 52 54 C59 47 58 38 54 31 C63 38 69 48 62 59 C55 69 55 76 64 86 C59 88 55 87 52 84 Z"
            fill={`url(#${flowGradientId})`}
            opacity="0.72"
          />
          <path
            className="ff-water-ribbon"
            d="M58 84 C49 72 55 64 64 55 C75 44 61 35 72 23"
            stroke={`url(#${flowGradientId})`}
            strokeWidth="7.8"
            fill="none"
            strokeLinecap="round"
            opacity="0.82"
          />
          <path
            className="ff-water-ribbon ff-water-ribbon-delay"
            d="M52 82 C44 70 58 65 58 55 C58 45 48 39 56 31"
            stroke={`url(#${flowGradientId})`}
            strokeWidth="5.4"
            fill="none"
            strokeLinecap="round"
            opacity="0.78"
          />
          <path className="ff-water-highlight" d="M62 82 C55 72 62 63 68 54 C74 45 65 37 75 24" stroke={`url(#${flowHighlightId})`} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path className="ff-water-highlight ff-water-highlight-delay" d="M55 78 C49 68 57 61 58 52 C59 43 53 38 58 32" stroke={`url(#${flowHighlightId})`} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <g className="forgeflow-mark__droplets" fill="#9be8ff">
            <circle className="ff-water-droplet ff-water-droplet-1" cx="47" cy="43" r="1.7" />
            <circle className="ff-water-droplet ff-water-droplet-2" cx="77" cy="44" r="2.2" />
            <circle className="ff-water-droplet ff-water-droplet-3" cx="84" cy="57" r="1.4" />
            <path className="ff-water-droplet ff-water-droplet-4" d="M41 60 C36 56 35 51 40 48 C45 51 47 56 45 62 C43 62 42 61 41 60 Z" />
            <path className="ff-water-droplet ff-water-droplet-5" d="M74 22 C75 15 80 13 84 15 C83 21 79 25 73 26 C73 24 73 23 74 22 Z" />
          </g>
        </g>

        <g className="forgeflow-mark__impact">
          <ellipse cx="62" cy="87" rx="20" ry="12" fill={`url(#${impactGradientId})`} filter={`url(#${softGlowId})`} />
          <path className="ff-impact-burst" d="M62 75 L65 84 L77 81 L68 89 L80 94 L66 94 L64 104 L60 94 L48 97 L56 89 L46 82 L59 84 Z" fill="#facc15" opacity="0.88" />
          <circle cx="62" cy="87" r="5" fill="#fff7ad" opacity="0.98" />
          <circle cx="62" cy="87" r="9" fill="#fb923c" opacity="0.36" />
        </g>

        <g className="forgeflow-mark__sparks" fill="none" strokeLinecap="round">
          <path className="ff-spark ff-spark-1" d="M49 83 L37 72" stroke="#fb923c" strokeWidth="2" />
          <path className="ff-spark ff-spark-2" d="M51 91 L39 95" stroke="#f97316" strokeWidth="1.8" />
          <path className="ff-spark ff-spark-3" d="M58 77 L54 65" stroke="#facc15" strokeWidth="1.5" />
          <path className="ff-spark ff-spark-4" d="M73 86 L86 83" stroke="#fb923c" strokeWidth="1.8" />
          <path className="ff-spark ff-spark-5" d="M75 94 L87 99" stroke="#f97316" strokeWidth="1.5" />
        </g>

        <g className="forgeflow-mark__anvil" stroke="#5f7188" strokeLinejoin="round">
          <path d="M24 85 H100 C105 85 107 87 104 90 L86 100 C80 103 77 108 79 116 H45 C47 107 44 102 38 99 L20 90 C17 87 19 85 24 85 Z" fill="#3e4f63" stroke="#8494a8" strokeWidth="1.7" />
          <path d="M35 88 H89 V96 H35 Z" fill="#273648" stroke="#aab5c5" strokeWidth="1.4" />
          <path d="M41 96 C51 104 51 112 42 118 H81 C72 112 72 104 83 96 Z" fill={`url(#${anvilGradientId})`} stroke="#52647a" strokeWidth="1.7" />
          <path d="M34 118 H52 V124 H32 V120 Z" fill="#263648" stroke="#52647a" strokeWidth="1.5" />
          <path d="M72 118 H91 V124 H71 V120 Z" fill="#263648" stroke="#52647a" strokeWidth="1.5" />
          <path d="M22 87 H102" stroke="#bcc8d8" strokeWidth="1.5" opacity="0.78" />
          <path d="M36 91 H89" stroke="#d7deea" strokeWidth="1.1" opacity="0.68" />
        </g>

        <g className="forgeflow-mark__hammer" transform="rotate(29 82 77)" strokeLinejoin="round">
          <rect x="78" y="70" width="48" height="10" rx="4.5" fill={`url(#${handleGradientId})`} stroke="#5f3828" strokeWidth="1.4" />
          <path d="M83 72 H121" stroke="#d08c54" strokeWidth="1.1" opacity="0.45" />
          <path
            d="M66 52 H82 L90 59 L83 86 H66 L59 79 L62 60 Z"
            fill={`url(#${metalGradientId})`}
            stroke="#d8e1ec"
            strokeWidth="1.8"
          />
          <path d="M67 55 H80 L86 61" stroke="#f4f8ff" strokeWidth="1.4" opacity="0.72" />
          <path d="M66 72 L61 79" stroke="#f4f8ff" strokeWidth="1.3" opacity="0.68" />
          <path d="M82 61 L76 84" stroke="#3a4658" strokeWidth="1.1" opacity="0.48" />
        </g>
      </svg>
    </div>
  );
};
