import type { ReactNode } from 'react';

const icon = (paths: ReactNode) =>
  function Icon() {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {paths}
      </svg>
    );
  };

export const Today = icon(<><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" /></>);
export const Thought = icon(<path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 20l1.6-4.3A7.5 7.5 0 1 1 20 11.5z" />);
export const Thread = icon(<><circle cx="6" cy="5" r="2" /><circle cx="17" cy="12" r="2" /><circle cx="17" cy="19" r="2" /><path d="M6 7v3a2 2 0 0 0 2 2h7M6 10v7a2 2 0 0 0 2 2h7" /></>);
export const Wish = icon(<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" />);
export const All = icon(<><circle cx="10.5" cy="10.5" r="6" /><path d="M20 20l-5-5" /></>);
export const Command = icon(<path d="M9 9h6v6H9zM9 9H6.5A2.5 2.5 0 1 1 9 6.500zm6 0V6.500A2.500 2.500 0 1 1 17.500 9zm0 6h2.500a2.500 2.500 0 1 1-2.500 2.500zm-6 0v2.500A2.500 2.500 0 1 1 6.500 15z" />);
export const Sun = icon(<><circle cx="12" cy="12" r="4.500" /><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400" /></>);
export const Moon = icon(<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z" />);
export const More = icon(<><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>);
export const Plus = icon(<path d="M12 5v14M5 12h14" />);
export const Close = icon(<path d="M6 6l12 12M18 6L6 18" />);
export const Check = icon(<path className="tick" pathLength="1" d="M5 12.500l4.500 4.500L19 7.500" />);
/* The three stages of a thought. */
export const Seed = icon(<path d="M12 4c4.500 3.500 6.500 7.500 5.500 11a5.700 5.700 0 0 1-11 0C5.500 11.500 7.500 7.500 12 4zM12 17v-5" />);
export const Sprout = icon(<path d="M12 20v-8M12 14c0-3.500 2.500-6 6.500-6 0 3.500-2.500 6-6.500 6zM12 12c0-3.500-2.500-6-6.500-6 0 3.500 2.500 6 6.500 6z" />);
export const Bloom = icon(<><circle cx="12" cy="12" r="2.500" /><path d="M12 9.500a3 3 0 1 1 0-6 3 3 0 0 1 0 6zM14.500 12a3 3 0 1 1 6 0 3 3 0 0 1-6 0zM12 14.500a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM9.500 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" /></>);
