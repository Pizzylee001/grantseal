'use client';

import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface NotarySealProps {
  status: 'sealed' | 'ready' | 'pending';
  labelTop?: string;
  labelBottom?: string;
  size?: number;
  animateStamp?: boolean;
}

export function NotarySeal({
  status,
  labelTop = 'SOLANA DEVNET',
  labelBottom = 'GRANTSEAL',
  size = 88,
  animateStamp = false,
}: NotarySealProps) {
  const reduceMotion = useReducedMotion();
  const uid = useId().replace(/:/g, '');
  const topArcId = `seal-top-${uid}`;
  const bottomArcId = `seal-bot-${uid}`;

  const isSealed = status === 'sealed';
  const strokeColor = isSealed
    ? '#A31632'
    : status === 'ready'
      ? '#11694E'
      : '#646E82';
  const fillTint = isSealed
    ? '#FBECEF'
    : status === 'ready'
      ? '#E6F4EF'
      : '#DCE1EA';

  const centerText = isSealed ? 'SEALED' : status === 'ready' ? 'READY' : 'AUDIT';

  const svg = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={
        isSealed
          ? 'Attested and sealed on Solana Devnet'
          : status === 'ready'
            ? 'All required clauses verified, ready to seal'
            : 'Pending rubric verification'
      }
      className="shrink-0 select-none"
    >
      <defs>
        <path id={topArcId} d="M 18,50 A 32,32 0 1,1 82,50" />
        <path id={bottomArcId} d="M 16,50 A 34,34 0 0,0 84,50" />
      </defs>
      <circle
        cx="50"
        cy="50"
        r="46"
        fill={fillTint}
        stroke={strokeColor}
        strokeWidth="2.2"
      />
      <circle
        cx="50"
        cy="50"
        r="41"
        fill="none"
        stroke={strokeColor}
        strokeWidth="0.9"
        strokeDasharray="2.5 2.5"
      />
      <circle
        cx="50"
        cy="50"
        r="24"
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.2"
      />
      <text
        fill={strokeColor}
        fontSize="6.5"
        fontWeight="700"
        letterSpacing="1.1"
        fontFamily="var(--font-jetbrains-mono), monospace"
      >
        <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
          {labelTop}
        </textPath>
      </text>
      <text
        x="50"
        y="54.5"
        textAnchor="middle"
        fill={strokeColor}
        fontSize="13.5"
        fontWeight="800"
        letterSpacing="0.8"
        fontFamily="var(--font-outfit), sans-serif"
      >
        {centerText}
      </text>
      <text
        fill={strokeColor}
        fontSize="6.4"
        fontWeight="700"
        letterSpacing="1.2"
        fontFamily="var(--font-jetbrains-mono), monospace"
      >
        <textPath href={`#${bottomArcId}`} startOffset="50%" textAnchor="middle">
          {labelBottom}
        </textPath>
      </text>
    </svg>
  );

  if (!animateStamp || reduceMotion) {
    return (
      <div
        className="inline-flex items-center justify-center rounded-full"
        style={{ transform: isSealed ? 'rotate(-3deg)' : 'none' }}
      >
        {svg}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0.25, scale: 1.22, rotate: -10 }}
      animate={{ opacity: 1, scale: 1, rotate: -3 }}
      transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      className="inline-flex items-center justify-center rounded-full"
    >
      {svg}
    </motion.div>
  );
}
