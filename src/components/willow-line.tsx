export function WillowLine({ className = "" }: { className?: string }) {
  return (
    <div
      className={`relative my-6 flex items-center justify-center overflow-hidden pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <svg
        className="h-3 w-full max-w-xl text-primary/35 transition-opacity"
        viewBox="0 0 600 12"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M0 6 C 180 6, 240 10.5, 300 10.5 C 360 10.5, 420 1.5, 600 1.5"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <circle cx="300" cy="10.5" r="2.25" className="fill-primary" />
        <circle cx="300" cy="10.5" r="4.5" className="stroke-primary/30" strokeWidth="1" />
      </svg>
    </div>
  );
}
