/**
 * Line icons in the style of Dave's UI atlas, drawn as SVG so they stay sharp
 * at any size. Colour comes from `currentColor`.
 */
import type { ReactElement } from 'react';

const P: Record<string, ReactElement> = {
  book: (
    <>
      <path d="M3 5c3-1.5 6-1.5 9 0v14c-3-1.5-6-1.5-9 0z" />
      <path d="M21 5c-3-1.5-6-1.5-9 0v14c3-1.5 6-1.5 9 0z" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-5 4-7 8-7s7 2 8 7" />
    </>
  ),
  bag: (
    <>
      <path d="M9 4h6l-1.5 3h-3z" />
      <path d="M10.5 7C6 9 4 13 5 17c.5 2.5 2.5 4 7 4s6.5-1.5 7-4c1-4-1-8-5.5-10" />
    </>
  ),
  compass: (
    <>
      <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  people: (
    <>
      <circle cx="12" cy="8" r="3" />
      <circle cx="5.5" cy="10" r="2.2" />
      <circle cx="18.5" cy="10" r="2.2" />
      <path d="M7 19c.5-3.5 2.5-5 5-5s4.5 1.5 5 5" />
      <path d="M2 18c.3-2.3 1.6-3.5 3.5-3.5M22 18c-.3-2.3-1.6-3.5-3.5-3.5" />
    </>
  ),
  star: <path d="M12 2l1.8 8.2L22 12l-8.2 1.8L12 22l-1.8-8.2L2 12l8.2-1.8z" />,
  banner: (
    <>
      <path d="M6 3h12v18l-6-4-6 4z" />
      <path d="M12 7v6M9.5 9.5h5" />
    </>
  ),
  scroll: (
    <>
      <path d="M7 4h11v14a3 3 0 0 1-3 3H6a3 3 0 0 1 0-6h1z" />
      <path d="M10 8h5M10 11h5" />
    </>
  ),
  heart: <path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" />,
  coins: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="2.5" />
      <path d="M5 6v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6" />
      <path d="M5 10v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4" />
      <path d="M5 14v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4" />
    </>
  ),
  pin: (
    <>
      <path d="M12 22s-7-7-7-12a7 7 0 0 1 14 0c0 5-7 12-7 12z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  hourglass: (
    <>
      <path d="M6 3h12M6 21h12" />
      <path d="M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
    </>
  ),
  map: (
    <>
      <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  dagger: (
    <>
      <path d="M14 3l7 7-9 9-4 1 1-4z" />
      <path d="M5 19l-2 2M8 13l3 3" />
    </>
  ),
  swords: <path d="M4 4l10 10M20 4L10 14M3 17l4 4M17 21l4-4M5 19l3-3M19 19l-3-3" />,
  cross: <path d="M12 2v20M7 7h10" />,
  feather: <path d="M20 4C11 4 6 9 5 19l-2 2M5 19c6 0 11-3 12-9M9 15h5" />,
  rest: <path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z" />,
  hammer: (
    <>
      <path d="M4 20l9-9" />
      <path d="M11 6l4-3 6 6-3 4z" />
    </>
  ),
  pen: <path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4" />,
  send: <path d="M3 12l18-8-6 18-3-8z" />,
  laurel: (
    <path d="M12 21c-5-2-8-6-8-12M12 21c5-2 8-6 8-12M6 14c-2 0-3-1-3-3M18 14c2 0 3-1 3-3M5 9c-1.5-.5-2-2-1.5-3.5M19 9c1.5-.5 2-2 1.5-3.5" />
  ),
  // One per attribute (D22).
  strength: <path d="M6 14c0-4 2-8 6-8 3 0 4 2 4 4h-3l1 4h4c1 0 2 1 2 2v2H6z" />,
  dexterity: <path d="M12 3v6M8 5v6M16 5v6M5 10c0 6 3 10 7 10s7-4 7-10" />,
  agility: <path d="M4 18c4-1 7-4 9-9M9 6l4 3 4-4M13 9l2 5 5 1" />,
  endurance: <path d="M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z" />,
  vitality: (
    <path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11zM8 12h2l1-2 2 4 1-2h2" />
  ),
  intellect: (
    <>
      <path d="M9 4a4 4 0 0 0-4 4c-2 1-2 4 0 5 0 3 2 5 5 5h4c3 0 5-2 5-5 2-1 2-4 0-5a4 4 0 0 0-4-4z" />
      <path d="M12 4v14" />
    </>
  ),
  perception: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  willpower: <path d="M12 2l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" />,
  charisma: <path d="M4 12a8 6 0 0 1 16 0c0 3-3 5-6 5l-4 4v-4c-3-1-6-2-6-5z" />,
  intuition: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 0 0 18M12 8a4 4 0 0 1 0 8" />
    </>
  ),
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {P[name] ?? P.star}
    </svg>
  );
}
