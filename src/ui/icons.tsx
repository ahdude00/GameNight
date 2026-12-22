const paths = {
  games: <><rect x="4" y="7" width="11" height="14" rx="2" transform="rotate(-8 9 14)" /><path d="M13 4l6 1.5a2 2 0 0 1 1.4 2.4L18 18" /></>,
  rank: <path d="M5 20v-6h4v6M10 20V6h4v14M15 20v-9h4v9" />,
  people: <><circle cx="9" cy="8" r="4" /><path d="M2 20a7 7 0 0 1 14 0M16 4.500a4 4 0 0 1 0 7M22 20a7 7 0 0 0-4-6" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  crown: <path d="M4 8l4 4 4-7 4 7 4-4-2 11H6z" />,
  undo: <><path d="M8 5L4 9l4 4" /><path d="M4 9h10a5 5 0 0 1 0 10h-3" /></>,
  skip: <><path d="M5 6l8 6-8 6z" /><path d="M18 6v12" /></>,
  leave: <><circle cx="9" cy="8" r="4" /><path d="M3 20a6 6 0 0 1 12 0" /><path d="M16 11h6" /></>,
  join: <><circle cx="9" cy="8" r="4" /><path d="M3 20a6 6 0 0 1 12 0" /><path d="M16 11h6M19 8v6" /></>,
  restart: <><path d="M19 12a7 7 0 1 1-2-5" /><path d="M19 3v5h-5" /></>,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V4H4v12h4" /></>,
  check: <path d="M5 12l5 5 9-10" />,
  plus: <path d="M12 5v14M5 12h14" />,
  star: <path d="M12 3l2.700 5.800 6.300.7-4.700 4.300 1.300 6.200L12 16.900 6.400 20l1.300-6.200L3 9.500l6.300-.7z" />,
};
export type IconName = keyof typeof paths;

export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{paths[name]}</svg>
);
