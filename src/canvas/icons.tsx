import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const SelectIcon = () => (
  <Icon>
    <path d="M5 3l10 6.5-4.4 1.2L9 15.5z" />
  </Icon>
);
export const RectIcon = () => (
  <Icon>
    <rect x="3" y="5" width="14" height="10" rx="1" />
  </Icon>
);
export const EllipseIcon = () => (
  <Icon>
    <ellipse cx="10" cy="10" rx="7" ry="5.5" />
  </Icon>
);
export const DiamondIcon = () => (
  <Icon>
    <path d="M10 3l7 7-7 7-7-7z" />
  </Icon>
);
export const TextIcon = () => (
  <Icon>
    <path d="M4 5V4h12v1M10 4v12M8 16h4" />
  </Icon>
);
export const LineIcon = () => (
  <Icon>
    <path d="M4 16L16 4M16 4h-5M16 4v5" />
  </Icon>
);
export const ImageIcon = () => (
  <Icon>
    <rect x="3" y="4" width="14" height="12" rx="1" />
    <circle cx="7.5" cy="8.5" r="1.3" />
    <path d="M3.5 15l4.5-4 3 2.5 2.5-2 3 3.5" />
  </Icon>
);
export const UndoIcon = () => (
  <Icon>
    <path d="M7 6L4 9l3 3" />
    <path d="M4 9h8a4 4 0 010 8H9" />
  </Icon>
);
export const RedoIcon = () => (
  <Icon>
    <path d="M13 6l3 3-3 3" />
    <path d="M16 9H8a4 4 0 000 8h3" />
  </Icon>
);
export const ZoomOutIcon = () => (
  <Icon>
    <circle cx="9" cy="9" r="5.5" />
    <path d="M13 13l4 4M6.5 9h5" />
  </Icon>
);
export const ZoomInIcon = () => (
  <Icon>
    <circle cx="9" cy="9" r="5.5" />
    <path d="M13 13l4 4M6.5 9h5M9 6.5v5" />
  </Icon>
);
export const FitIcon = () => (
  <Icon>
    <path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" />
  </Icon>
);
export const AlignLeftIcon = () => (
  <Icon>
    <path d="M3 5h14M3 9h9M3 13h14M3 17h9" />
  </Icon>
);
export const AlignCenterIcon = () => (
  <Icon>
    <path d="M3 5h14M5.5 9h9M3 13h14M5.5 17h9" />
  </Icon>
);
export const AlignRightIcon = () => (
  <Icon>
    <path d="M3 5h14M8 9h9M3 13h14M8 17h9" />
  </Icon>
);
export const LibraryIcon = () => (
  <Icon>
    <rect x="3" y="3" width="6" height="6" rx="1" />
    <circle cx="14" cy="6" r="3" />
    <path d="M6 11l3 6H3zM11.5 11.5h5v5h-5z" />
  </Icon>
);
export const GridSnapIcon = () => (
  <Icon>
    <path d="M3 3v14M10 3v14M17 3v14M3 3h14M3 10h14M3 17h14" strokeDasharray="1.5 2.5" />
    <circle cx="10" cy="10" r="2" />
  </Icon>
);
