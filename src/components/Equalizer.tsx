export function Equalizer({ className = '' }: { className?: string }) {
  return (
    <span className={`flex h-[18px] items-end justify-center gap-[2px] ${className}`}>
      <span className="eq-bar" />
      <span className="eq-bar" />
      <span className="eq-bar" />
    </span>
  );
}
