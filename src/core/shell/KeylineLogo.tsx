interface KeylineLogoProps {
  className?: string;
}

export function KeylineLogo({ className = "w-5 h-5" }: KeylineLogoProps) {
  return (
    <svg
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Keyline logo"
    >
      <rect width="512" height="512" rx="33" fill="white" />
      <path
        d="M244.1 377V132H290.3V229.3H296.6L376.05 132H435.2L333 252.75L438.7 377H377.8L296.6 277.6H290.3V377H244.1Z"
        fill="black"
      />
      <path
        d="M180.8 359V149H220.4V232.4H225.8L293.9 149H344.6L257 252.5L347.6 359H295.4L225.8 273.8H220.4V359H180.8Z"
        fill="white"
      />
      <path
        d="M89.1 377V132H135.3V335H247.3V377H89.1Z"
        fill="black"
      />
      <rect x="212" y="109" width="85" height="187" fill="white" />
    </svg>
  );
}
