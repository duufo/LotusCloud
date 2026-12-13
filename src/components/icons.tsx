import lotusArtwork from '../assets/lotus.png';
import type { ReactNode, SVGProps } from 'react';

type Props = { size?: number; className?: string } & SVGProps<SVGSVGElement>;

function Svg({ size = 22, className, children, ...rest }: Props & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const HomeIcon = (p: Props) => <Svg {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9.5V20h13V9.5" /><path d="M9.5 20v-6h5v6" /></Svg>;
export const SearchIcon = (p: Props) => <Svg {...p}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></Svg>;
export const LibraryIcon = (p: Props) => <Svg {...p}><path d="M4 4v16" /><path d="M9 4v16" /><path d="m14 5 5 15" /></Svg>;
export const ImportIcon = (p: Props) => <Svg {...p}><path d="M10 13a5 5 0 0 0 7.5.5l2-2A5 5 0 0 0 12.5 4.5l-1.2 1.2" /><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2A5 5 0 0 0 11.5 19.5l1.2-1.2" /></Svg>;
export const UserIcon = (p: Props) => <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></Svg>;
export const PlayIcon = ({ size = 22, ...p }: Props) => <Svg size={size} {...p}><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" /></Svg>;
export const PauseIcon = ({ size = 22, ...p }: Props) => <Svg size={size} {...p}><rect x="7" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none" /><rect x="13.5" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none" /></Svg>;
export const NextIcon = ({ size = 22, ...p }: Props) => <Svg size={size} {...p}><path d="M6 5.5v13l10-6.5z" fill="currentColor" stroke="none" /><path d="M18 5.5v13" /></Svg>;
export const PrevIcon = ({ size = 22, ...p }: Props) => <Svg size={size} {...p}><path d="M18 5.5v13L8 12z" fill="currentColor" stroke="none" /><path d="M6 5.5v13" /></Svg>;
export const ShuffleIcon = (p: Props) => <Svg {...p}><path d="M16 4h4v4" /><path d="M20 4 4 20" /><path d="M16 20h4v-4" /><path d="m20 20-4.5-4.5" /><path d="m4 4 5 5" /></Svg>;
export const RepeatIcon = (p: Props) => <Svg {...p}><path d="M17 3l3 3-3 3" /><path d="M4 12V9a3 3 0 0 1 3-3h13" /><path d="M7 21l-3-3 3-3" /><path d="M20 12v3a3 3 0 0 1-3 3H4" /></Svg>;
export const HeartIcon = ({ filled, ...p }: Props & { filled?: boolean }) => (
  <Svg {...p} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 20.3S3.8 15.4 3.8 9.9A4.6 4.6 0 0 1 12 7.1a4.6 4.6 0 0 1 8.2 2.8c0 5.5-8.2 10.4-8.2 10.4Z" />
  </Svg>
);
export const DownloadIcon = (p: Props) => <Svg {...p}><path d="M12 3v12" /><path d="m7.5 11 4.5 4.5L16.5 11" /><path d="M4.5 19.5h15" /></Svg>;
export const PlaylistIcon = (p: Props) => <Svg {...p}><path d="M4 6h12" /><path d="M4 11h12" /><path d="M4 16h7" /><circle cx="17" cy="16.5" r="3.5" /><path d="M17 14.5v4" /><path d="M15 16.5h4" /></Svg>;
export const ShareIcon = (p: Props) => <Svg {...p}><path d="m21 3-9 18-2.5-7.5L2 11z" /><path d="M21 3 9.5 13.5" /></Svg>;
export const SourceIcon = (p: Props) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3.5 12h17" /><path d="M12 3a15 15 0 0 1 0 18" /><path d="M12 3a15 15 0 0 0 0 18" /></Svg>;
export const MoreIcon = (p: Props) => <Svg {...p}><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" /></Svg>;
export const ChevronDownIcon = (p: Props) => <Svg {...p}><path d="m6 9 6 6 6-6" /></Svg>;
export const ChevronLeftIcon = (p: Props) => <Svg {...p}><path d="m14 6-6 6 6 6" /></Svg>;
export const MinusIcon = (p: Props) => <Svg {...p}><path d="M5 12h14" /></Svg>;
export const SquareIcon = (p: Props) => <Svg {...p}><rect x="5.5" y="5.5" width="13" height="13" rx="2" /></Svg>;
export const CloseIcon = (p: Props) => <Svg {...p}><path d="M6 6l12 12" /><path d="M18 6 6 18" /></Svg>;
export const SparklesIcon = (p: Props) => <Svg {...p}><path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></Svg>;
export const ClockIcon = (p: Props) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></Svg>;
export const FlameIcon = (p: Props) => <Svg {...p}><path d="M12 21c4 0 6.5-2.7 6.5-6.2 0-4.3-4.5-6-3.5-11.8-4 2.2-6 5-6 8.2 0 1.3.4 2.2.9 2.9-1.6-.3-2.8-1.5-3.2-3.1-1.3 1.6-2.2 3.4-2.2 5.2C4.5 18.6 7.6 21 12 21Z" /></Svg>;
export const TrashIcon = (p: Props) => <Svg {...p}><path d="M4 7h16" /><path d="M9 7V4.5h6V7" /><path d="M6.5 7l1 13h9l1-13" /></Svg>;
export const PlusIcon = (p: Props) => <Svg {...p}><path d="M12 5v14" /><path d="M5 12h14" /></Svg>;
export const VolumeIcon = (p: Props) => <Svg {...p}><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" /><path d="M15.5 9a4 4 0 0 1 0 6" /><path d="M18 6.5a8 8 0 0 1 0 11" /></Svg>;
export const CheckIcon = (p: Props) => <Svg {...p}><path d="m5 12 5 5L20 7" /></Svg>;
export const AlertIcon = (p: Props) => <Svg {...p}><path d="M12 3 2.5 20h19z" /><path d="M12 9v5" /><circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" /></Svg>;
export const DiscIcon = (p: Props) => <Svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /></Svg>;
export const SettingsIcon = (p: Props) => <Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15Z" /></Svg>;
export const MicIcon = (p: Props) => <Svg {...p}><rect x="9" y="2.5" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0" /><path d="M12 17.5V21" /><path d="M8.5 21h7" /></Svg>;
export const QueueIcon = (p: Props) => <Svg {...p}><path d="M4 6h11" /><path d="M4 11h11" /><path d="M4 16h7" /><path d="m16 13 5 3.5-5 3.5z" fill="currentColor" stroke="none" /></Svg>;
export const ExpandIcon = (p: Props) => <Svg {...p}><path d="M8 14l4-4 4 4" /><path d="M4 20h16" /></Svg>;
export const VolumeMuteIcon = (p: Props) => <Svg {...p}><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" /><path d="m16 9.5 5 5" /><path d="m21 9.5-5 5" /></Svg>;
export const SunIcon = (p: Props) => <Svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" /></Svg>;
export const MoonIcon = (p: Props) => <Svg {...p}><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" /></Svg>;
export const ImageIcon = (p: Props) => <Svg {...p}><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.6" /><path d="m4 18 5.5-5.5L14 17l3-3 3 3" /></Svg>;
export const EditIcon = (p: Props) => <Svg {...p}><path d="M4 20h4.5L20 8.5 15.5 4 4 15.5z" /><path d="m13.5 6 4.5 4.5" /></Svg>;
export const SlidersIcon = (p: Props) => <Svg {...p}><path d="M5 21v-7M5 10V3M12 21v-9M12 8V3M19 21v-5M19 12V3" /><path d="M2.5 14h5M9.5 12h5M16.5 16h5" /></Svg>;
export const GlobeIcon = (p: Props) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a13 13 0 0 1 4 9 13 13 0 0 1-4 9 13 13 0 0 1-4-9 13 13 0 0 1 4-9Z" /></Svg>;
export const RefreshIcon = (p: Props) => <Svg {...p}><path d="M20 11a8 8 0 1 0-2.3 6.3" /><path d="M20 4v7h-7" /></Svg>;
export const InfoIcon = (p: Props) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5" /><circle cx="12" cy="7.8" r="0.9" fill="currentColor" stroke="none" /></Svg>;
export const LotusIcon = ({size=24,className}:Props) => (
  <img src={lotusArtwork} alt="" width={size} height={size} className={className} draggable={false}/>
);
