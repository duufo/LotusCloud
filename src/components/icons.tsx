import lotusArtwork from '../assets/lotus.png';
import type { ReactNode, SVGProps } from 'react';

type Props = { size?: number; className?: string } & SVGProps<SVGSVGElement>;

function Svg({ size = 22, className, children, ...rest }: Props & { children: ReactNode }) {
  return (
    <svg
      width={Number(size)+2}
      height={Number(size)+2}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.95}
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

export const HomeIcon = (p:Props) => <Svg {...p}><path d="M3 10Q3 8 5 7L10 3Q12 1.5 14 3L19 7Q21 8 21 10V18Q21 21 18 21H6Q3 21 3 18Z M9 16H15" /></Svg>;
export const SearchIcon = (p:Props) => <Svg {...p}><path d="M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0M17 17l5 5M7 11q0-4 4-4" /></Svg>;
export const LibraryIcon = (p:Props) => <Svg {...p}><path d="M3 6Q3 4 5 4H9L12 7H19Q21 7 21 9V18Q21 21 18 21H6Q3 21 3 18ZM3 11H21" /></Svg>;
export const ImportIcon = (p:Props) => <Svg {...p}><path d="M12 2V15M7 10L12 15 17 10M3 14V18Q3 21 6 21H18Q21 21 21 18V14" /></Svg>;
export const UserIcon = (p:Props) => <Svg {...p}><path d="M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 21Q4 16 9 16H15Q20 16 21 21" /></Svg>;
export const PlayIcon = (p:Props) => <Svg {...p}><path d="M6 5Q6 2 9 4L20 11Q21 12 20 13L9 20Q6 22 6 19Z" fill="currentColor"/></Svg>;
export const PauseIcon = (p:Props) => <Svg {...p}><path d="M5 5Q5 4 6 4H9V20H6Q5 20 5 19ZM15 4H18Q19 4 19 5V19Q19 20 18 20H15Z" fill="currentColor"/></Svg>;
export const NextIcon = (p:Props) => <Svg {...p}><path d="M4 5L15 12 4 19ZM19 5V19" fill="currentColor"/></Svg>;
export const PrevIcon = (p:Props) => <Svg {...p}><path d="M20 5L9 12 20 19ZM5 5V19" fill="currentColor"/></Svg>;
export const ShuffleIcon = (p:Props) => <Svg {...p}><path d="M2 6H5C11 6 12 18 18 18H22M18 14L22 18 18 22M2 18H5Q8 18 10 15M14 9Q16 6 18 6H22M18 2L22 6 18 10" /></Svg>;
export const RepeatIcon = (p:Props) => <Svg {...p}><path d="M3 11V10Q3 6 7 6H20L16 2M21 13V14Q21 18 17 18H4L8 22" /></Svg>;
export const HeartIcon = ({filled,...p}:Props & {filled?:boolean}) => <Svg {...p}><path d="M12 21C9 19 2 14 2 8.5C2 3 9 1 12 6C15 1 22 3 22 8.5C22 14 15 19 12 21Z" fill={filled?"currentColor":"none"}/></Svg>;
export const DislikeIcon = (p:Props) => <Svg {...p}><path d="M12 21C9 19 2 14 2 8.5C2 3 9 1 12 6L10 11 14 13 12 17M15 4C19 2 22 5 22 9Q22 13 16 18" /></Svg>;
export const DownloadIcon = (p:Props) => <Svg {...p}><path d="M12 3V16M6 10L12 16 18 10M4 21H20" /></Svg>;
export const PlaylistIcon = (p:Props) => <Svg {...p}><path d="M3 5H20M3 11H12M3 17H9M18 12V22M13 17H23" /></Svg>;
export const ShareIcon = (p:Props) => <Svg {...p}><path d="M3 20Q4 7 14 8V3L22 12 14 20V15Q7 14 3 20Z" /></Svg>;
export const SourceIcon = (p:Props) => <Svg {...p}><path d="M10 14L14 10M7 10L4 13A5 5 0 0 0 11 20L14 17M10 7L13 4A5 5 0 0 1 20 11L17 14" /></Svg>;
export const MoreIcon = (p:Props) => <Svg {...p}><path d="M4 11V13M12 11V13M20 11V13" strokeWidth={3.5}/></Svg>;
export const ChevronDownIcon = (p:Props) => <Svg {...p}><path d="M4 8L12 16 20 8" /></Svg>;
export const ChevronLeftIcon = (p:Props) => <Svg {...p}><path d="M15 4L7 12 15 20" /></Svg>;
export const MinusIcon = (p:Props) => <Svg {...p}><path d="M4 12H20" /></Svg>;
export const SquareIcon = (p:Props) => <Svg {...p}><path d="M7 4H17Q20 4 20 7V17Q20 20 17 20H7Q4 20 4 17V7Q4 4 7 4Z" /></Svg>;
export const CloseIcon = (p:Props) => <Svg {...p}><path d="M5 5L19 19M19 5L5 19" /></Svg>;
export const SparklesIcon = (p:Props) => <Svg {...p}><path d="M10 3Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 3ZM19 2V8M16 5H22" /></Svg>;
export const ClockIcon = (p:Props) => <Svg {...p}><path d="M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 15" /></Svg>;
export const FlameIcon = (p:Props) => <Svg {...p}><path d="M11 2Q19 7 20 14A8 8 0 1 1 4 14L6 8 8 12Q12 8 11 2ZM10 21Q8 18 13 14Q16 18 14 21" /></Svg>;
export const TrashIcon = (p:Props) => <Svg {...p}><path d="M3 6H21M9 6V3H15V6M5 9L6 21H18L19 9M10 10V17M14 10V17" /></Svg>;
export const PlusIcon = (p:Props) => <Svg {...p}><path d="M3 12H21M12 3V21" /></Svg>;
export const VolumeIcon = (p:Props) => <Svg {...p}><path d="M3 9H7L13 4V20L7 15H3ZM17 9Q19 12 17 15M20 5Q25 12 20 19" /></Svg>;
export const CheckIcon = (p:Props) => <Svg {...p}><path d="M3 12L9 18 21 5" /></Svg>;
export const AlertIcon = (p:Props) => <Svg {...p}><path d="M10 4Q12 1 14 4L22 18Q23 21 20 21H4Q1 21 2 18ZM12 9V13M12 17V17.2" /></Svg>;
export const DiscIcon = (p:Props) => <Svg {...p}><path d="M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12M6 12Q6 7 11 6" /></Svg>;
export const SettingsIcon = (p:Props) => <Svg {...p}><path d="M10 3Q12 2 14 3L20 7Q21 8 21 10V15Q21 17 19 18L14 21Q12 22 10 21L5 18Q3 17 3 15V9Q3 8 5 7ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12" /></Svg>;
export const MicIcon = (p:Props) => <Svg {...p}><path d="M8 6A4 4 0 0 1 16 6V11A4 4 0 1 1 8 11ZM4 10Q4 18 12 18T20 10M12 18V22" /></Svg>;
export const QueueIcon = (p:Props) => <Svg {...p}><path d="M3 5H21M3 12H11M3 19H11M16 10L22 15 16 20Z" /></Svg>;
export const ExpandIcon = (p:Props) => <Svg {...p}><path d="M3 10V4H9M15 4H21V10M21 14V20H15M9 20H3V14" /></Svg>;
export const VolumeMuteIcon = (p:Props) => <Svg {...p}><path d="M2 9H6L12 4V20L6 15H2ZM16 9L22 15M22 9L16 15" /></Svg>;
export const SunIcon = (p:Props) => <Svg {...p}><path d="M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 1V3M12 21V23M1 12H3M21 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4" /></Svg>;
export const MoonIcon = (p:Props) => <Svg {...p}><path d="M20 15A9 9 0 1 1 9 3Q7 15 20 15Z" /></Svg>;
export const ImageIcon = (p:Props) => <Svg {...p}><path d="M6 3H18Q21 3 21 6V18Q21 21 18 21H6Q3 21 3 18V6Q3 3 6 3ZM3 16L9 11 14 16 17 13 21 17M15 8H16" /></Svg>;
export const EditIcon = (p:Props) => <Svg {...p}><path d="M3 21L4 15 16 3Q18 1 21 5L21 7 9 20ZM13 6L18 11" /></Svg>;
export const SlidersIcon = (p:Props) => <Svg {...p}><path d="M2 7H6M10 7H22M2 17H14M18 17H22M6 4H10V10H6ZM14 14H18V20H14Z" /></Svg>;
export const GlobeIcon = (p:Props) => <Svg {...p}><path d="M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M2 12H22M12 2Q4 12 12 22Q20 12 12 2Z" /></Svg>;
export const RefreshIcon = (p:Props) => <Svg {...p}><path d="M21 10A9 9 0 0 0 4 8M21 4V10H15M3 14A9 9 0 0 0 20 16M3 20V14H9" /></Svg>;
export const InfoIcon = (p:Props) => <Svg {...p}><path d="M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M10 11H12V17H14M12 7V7.2" /></Svg>;
export const LotusIcon = ({size=24,className}:Props) => (
  <img src={lotusArtwork} alt="" width={size} height={size} className={className} draggable={false}/>
);
